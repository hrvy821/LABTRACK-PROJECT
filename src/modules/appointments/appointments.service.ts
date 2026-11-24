import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { Appointment, AppointmentStatus } from './entities/appointment.entity';
import { AppointmentEquipment } from './entities/appointment-equipment.entity';
import { Laboratory, LaboratoryStatus } from '../laboratories/entities/laboratory.entity';
import {
  Equipment,
  EquipmentCondition,
  EquipmentAvailabilityStatus,
} from '../equipment/entities/equipment.entity';
import { CreateAppointmentDto } from './dto/create-appointment.dto';
import { UpdateAppointmentDto } from './dto/update-appointment.dto';

@Injectable()
export class AppointmentsService {
  private readonly logger = new Logger(AppointmentsService.name);

  constructor(
    @InjectRepository(Appointment)
    private readonly appointmentRepository: Repository<Appointment>,
    @InjectRepository(AppointmentEquipment)
    private readonly appointmentEquipmentRepository: Repository<AppointmentEquipment>,
    @InjectRepository(Laboratory)
    private readonly laboratoryRepository: Repository<Laboratory>,
    @InjectRepository(Equipment)
    private readonly equipmentRepository: Repository<Equipment>,
    private readonly dataSource: DataSource,
  ) {}

  /**
   * Helper: Validates start and end time semantics.
   * Format: HH:mm (24-hour military format).
   * Invariant: startTime < endTime.
   */
  private validateTimeWindow(startTime: string, endTime: string): void {
    if (startTime >= endTime) {
      throw new BadRequestException(
        `Start time (${startTime}) must be strictly before end time (${endTime}).`,
      );
    }
  }

  /**
   * Helper: Checks whether two time windows overlap.
   * Mathematical invariant: Overlap iff S1 < E2 AND E1 > S2.
   * Adjacent slots (e.g. 09:00-10:00 and 10:00-11:00) do NOT overlap.
   */
  private isTimeOverlapping(
    s1: string,
    e1: string,
    s2: string,
    e2: string,
  ): boolean {
    return s1 < e2 && e1 > s2;
  }

  /**
   * POST /appointments
   * Creates an appointment with full schedule conflict detection and optional equipment reservations.
   * Concurrency-safe: Runs all checks and inserts inside an atomic database transaction.
   */
  async create(
    createDto: CreateAppointmentDto,
    userId?: number | null,
  ): Promise<Appointment> {
    const {
      laboratoryId,
      requesterName,
      requesterEmail,
      appointmentDate,
      startTime,
      endTime,
      purpose,
      equipmentIds,
    } = createDto;

    // 1. Time semantics validation
    this.validateTimeWindow(startTime, endTime);

    // 2. Validate laboratory existence and operational status
    const laboratory = await this.laboratoryRepository.findOne({
      where: { id: laboratoryId },
    });

    if (!laboratory) {
      throw new NotFoundException(`Laboratory with ID ${laboratoryId} not found.`);
    }

    if (laboratory.status !== LaboratoryStatus.AVAILABLE) {
      throw new BadRequestException(
        `Laboratory "${laboratory.name}" (${laboratory.laboratoryCode}) is currently ${laboratory.status} and cannot accept reservations.`,
      );
    }

    // 3. Atomic transaction execution for concurrency safety
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      // 3A. Laboratory room schedule collision query
      // Overlap condition: S1 < E2 AND E1 > S2 on the same laboratory and date
      const roomConflict = await queryRunner.manager
        .createQueryBuilder(Appointment, 'appt')
        .where('appt.laboratoryId = :laboratoryId', { laboratoryId })
        .andWhere('appt.appointmentDate = :appointmentDate', { appointmentDate })
        .andWhere('appt.status IN (:...activeStatuses)', {
          activeStatuses: [AppointmentStatus.PENDING, AppointmentStatus.CONFIRMED],
        })
        .andWhere('appt.startTime < :endTime', { endTime })
        .andWhere('appt.endTime > :startTime', { startTime })
        .getOne();

      if (roomConflict) {
        throw new ConflictException(
          `Schedule collision: Laboratory "${laboratory.name}" is already booked on ${appointmentDate} from ${roomConflict.startTime} to ${roomConflict.endTime} (Status: ${roomConflict.status}).`,
        );
      }

      // 3B. Equipment validation and double-booking conflict check
      const equipmentItemsToReserve: Equipment[] = [];
      if (equipmentIds && equipmentIds.length > 0) {
        const uniqueEquipmentIds = Array.from(new Set(equipmentIds));

        for (const eqId of uniqueEquipmentIds) {
          const equipment = await queryRunner.manager.findOne(Equipment, {
            where: { id: eqId },
          });

          if (!equipment) {
            throw new NotFoundException(`Equipment with ID ${eqId} not found.`);
          }

          // Condition invariant: Damaged or needs repair equipment cannot be reserved
          if (
            equipment.condition === EquipmentCondition.DAMAGED ||
            equipment.condition === EquipmentCondition.NEEDS_REPAIR
          ) {
            throw new BadRequestException(
              `Equipment "${equipment.equipmentName}" (${equipment.assetCode}) is in ${equipment.condition} condition and cannot be reserved.`,
            );
          }

          // Availability status invariant: Under maintenance equipment cannot be reserved
          if (
            equipment.availabilityStatus === EquipmentAvailabilityStatus.MAINTENANCE
          ) {
            throw new BadRequestException(
              `Equipment "${equipment.equipmentName}" (${equipment.assetCode}) is under MAINTENANCE and cannot be reserved.`,
            );
          }

          // Affiliation invariant: Must belong to the reserved laboratory OR be general inventory
          if (
            equipment.laboratoryId !== null &&
            equipment.laboratoryId !== laboratoryId
          ) {
            throw new BadRequestException(
              `Equipment "${equipment.equipmentName}" (${equipment.assetCode}) is stationed in a different laboratory and cannot be reserved for this facility.`,
            );
          }

          // Concurrency & Double-booking check: Equipment already reserved in an overlapping active appointment
          const equipmentConflict = await queryRunner.manager
            .createQueryBuilder(AppointmentEquipment, 'ae')
            .innerJoinAndSelect('ae.appointment', 'appt')
            .where('ae.equipmentId = :equipmentId', { equipmentId: eqId })
            .andWhere('appt.appointmentDate = :appointmentDate', { appointmentDate })
            .andWhere('appt.status IN (:...activeStatuses)', {
              activeStatuses: [AppointmentStatus.PENDING, AppointmentStatus.CONFIRMED],
            })
            .andWhere('appt.startTime < :endTime', { endTime })
            .andWhere('appt.endTime > :startTime', { startTime })
            .getOne();

          if (equipmentConflict) {
            throw new ConflictException(
              `Equipment collision: Equipment "${equipment.equipmentName}" (${equipment.assetCode}) is already reserved for another appointment on ${appointmentDate} between ${equipmentConflict.appointment.startTime} and ${equipmentConflict.appointment.endTime}.`,
            );
          }

          equipmentItemsToReserve.push(equipment);
        }
      }

      // 3C. Create and persist Appointment header
      const appointment = queryRunner.manager.create(Appointment, {
        laboratoryId,
        requesterName: requesterName.trim(),
        requesterEmail: requesterEmail.trim().toLowerCase(),
        appointmentDate,
        startTime,
        endTime,
        purpose: purpose.trim(),
        status: AppointmentStatus.PENDING,
        userId: userId ?? null,
      });

      const savedAppointment = await queryRunner.manager.save(appointment);

      // 3D. Create and persist AppointmentEquipment junction rows
      const savedEquipments: AppointmentEquipment[] = [];
      for (const eq of equipmentItemsToReserve) {
        const apptEquip = queryRunner.manager.create(AppointmentEquipment, {
          appointmentId: savedAppointment.id,
          equipmentId: eq.id,
        });
        const savedAe = await queryRunner.manager.save(apptEquip);
        savedAe.equipment = eq;
        savedEquipments.push(savedAe);
      }

      await queryRunner.commitTransaction();

      savedAppointment.laboratory = laboratory;
      savedAppointment.appointmentEquipments = savedEquipments;
      return savedAppointment;
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  /**
   * GET /appointments
   * List appointments with optional laboratory, status, and date query filters.
   */
  async findAll(filter?: {
    laboratoryId?: number;
    status?: AppointmentStatus;
    date?: string;
  }): Promise<Appointment[]> {
    const query = this.appointmentRepository
      .createQueryBuilder('appt')
      .leftJoinAndSelect('appt.laboratory', 'laboratory')
      .leftJoinAndSelect('appt.user', 'user')
      .leftJoinAndSelect('appt.appointmentEquipments', 'appointmentEquipments')
      .leftJoinAndSelect('appointmentEquipments.equipment', 'equipment');

    if (filter?.laboratoryId) {
      query.andWhere('appt.laboratoryId = :laboratoryId', {
        laboratoryId: filter.laboratoryId,
      });
    }

    if (filter?.status) {
      query.andWhere('appt.status = :status', { status: filter.status });
    }

    if (filter?.date) {
      query.andWhere('appt.appointmentDate = :date', { date: filter.date });
    }

    query.orderBy('appt.appointmentDate', 'ASC').addOrderBy('appt.startTime', 'ASC');

    return query.getMany();
  }

  /**
   * GET /appointments/by-date?date=YYYY-MM-DD
   * Static route before :id. Returns appointments matching the specified date.
   */
  async findByDate(date: string): Promise<Appointment[]> {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      throw new BadRequestException('Date parameter must be formatted as YYYY-MM-DD.');
    }
    return this.findAll({ date });
  }

  /**
   * GET /appointments/by-laboratory/:laboratoryId
   * Static sub-route before :id. Returns appointments stationed in the specified laboratory.
   */
  async findByLaboratory(laboratoryId: number): Promise<Appointment[]> {
    const lab = await this.laboratoryRepository.findOne({
      where: { id: laboratoryId },
    });
    if (!lab) {
      throw new NotFoundException(`Laboratory with ID ${laboratoryId} not found.`);
    }

    return this.findAll({ laboratoryId });
  }

  /**
   * GET /appointments/:id
   * Retrieve single appointment details including relations.
   */
  async findOne(id: number): Promise<Appointment> {
    const appointment = await this.appointmentRepository.findOne({
      where: { id },
      relations: [
        'laboratory',
        'user',
        'appointmentEquipments',
        'appointmentEquipments.equipment',
      ],
    });

    if (!appointment) {
      throw new NotFoundException(`Appointment with ID ${id} not found.`);
    }

    return appointment;
  }

  /**
   * PATCH /appointments/:id
   * Update appointment details. Re-verifies time window and collision overlap if times or laboratory change.
   */
  async update(id: number, updateDto: UpdateAppointmentDto): Promise<Appointment> {
    const appointment = await this.findOne(id);

    const targetDate = updateDto.appointmentDate ?? appointment.appointmentDate;
    const targetStart = updateDto.startTime ?? appointment.startTime;
    const targetEnd = updateDto.endTime ?? appointment.endTime;
    const targetLabId = updateDto.laboratoryId ?? appointment.laboratoryId;

    // Validate times if updated
    if (updateDto.startTime || updateDto.endTime) {
      this.validateTimeWindow(targetStart, targetEnd);
    }

    // Check collision if date, times, or lab changed
    const scheduleChanged =
      targetDate !== appointment.appointmentDate ||
      targetStart !== appointment.startTime ||
      targetEnd !== appointment.endTime ||
      targetLabId !== appointment.laboratoryId;

    if (scheduleChanged) {
      const conflict = await this.appointmentRepository
        .createQueryBuilder('appt')
        .where('appt.laboratoryId = :laboratoryId', { laboratoryId: targetLabId })
        .andWhere('appt.appointmentDate = :appointmentDate', {
          appointmentDate: targetDate,
        })
        .andWhere('appt.id != :id', { id })
        .andWhere('appt.status IN (:...activeStatuses)', {
          activeStatuses: [AppointmentStatus.PENDING, AppointmentStatus.CONFIRMED],
        })
        .andWhere('appt.startTime < :endTime', { endTime: targetEnd })
        .andWhere('appt.endTime > :startTime', { startTime: targetStart })
        .getOne();

      if (conflict) {
        throw new ConflictException(
          `Schedule collision: Laboratory is already booked on ${targetDate} from ${conflict.startTime} to ${conflict.endTime}.`,
        );
      }
    }

    if (updateDto.requesterName !== undefined) {
      appointment.requesterName = updateDto.requesterName.trim();
    }
    if (updateDto.requesterEmail !== undefined) {
      appointment.requesterEmail = updateDto.requesterEmail.trim().toLowerCase();
    }
    if (updateDto.purpose !== undefined) {
      appointment.purpose = updateDto.purpose.trim();
    }
    if (updateDto.status !== undefined) {
      appointment.status = updateDto.status;
    }
    appointment.appointmentDate = targetDate;
    appointment.startTime = targetStart;
    appointment.endTime = targetEnd;
    appointment.laboratoryId = targetLabId;

    return this.appointmentRepository.save(appointment);
  }

  /**
   * PATCH /appointments/:id/confirm
   * Status transition: PENDING -> CONFIRMED.
   */
  async confirm(id: number): Promise<Appointment> {
    const appointment = await this.findOne(id);

    if (appointment.status === AppointmentStatus.CONFIRMED) {
      throw new BadRequestException('Appointment is already confirmed.');
    }

    if (appointment.status === AppointmentStatus.CANCELLED) {
      throw new BadRequestException('Cannot confirm a cancelled appointment.');
    }

    appointment.status = AppointmentStatus.CONFIRMED;
    return this.appointmentRepository.save(appointment);
  }

  /**
   * PATCH /appointments/:id/cancel
   * Status transition: PENDING or CONFIRMED -> CANCELLED.
   * Immediately releases room and equipment capacity.
   */
  async cancel(id: number): Promise<Appointment> {
    const appointment = await this.findOne(id);

    if (appointment.status === AppointmentStatus.CANCELLED) {
      throw new BadRequestException('Appointment is already cancelled.');
    }

    appointment.status = AppointmentStatus.CANCELLED;
    return this.appointmentRepository.save(appointment);
  }

  /**
   * GET /appointments/summary
   * Returns live operational aggregate counts across laboratories, equipment, and appointments.
   */
  async getSummary() {
    const [
      totalLaboratories,
      availableLaboratories,
      totalEquipment,
      availableEquipment,
      totalAppointments,
      pendingAppointments,
      confirmedAppointments,
      cancelledAppointments,
    ] = await Promise.all([
      this.laboratoryRepository.count(),
      this.laboratoryRepository.count({
        where: { status: LaboratoryStatus.AVAILABLE },
      }),
      this.equipmentRepository.count(),
      this.equipmentRepository.count({
        where: {
          availabilityStatus: EquipmentAvailabilityStatus.AVAILABLE,
          condition: EquipmentCondition.GOOD,
        },
      }),
      this.appointmentRepository.count(),
      this.appointmentRepository.count({
        where: { status: AppointmentStatus.PENDING },
      }),
      this.appointmentRepository.count({
        where: { status: AppointmentStatus.CONFIRMED },
      }),
      this.appointmentRepository.count({
        where: { status: AppointmentStatus.CANCELLED },
      }),
    ]);

    return {
      laboratories: {
        total: totalLaboratories,
        available: availableLaboratories,
      },
      equipment: {
        total: totalEquipment,
        available: availableEquipment,
      },
      appointments: {
        total: totalAppointments,
        byStatus: {
          PENDING: pendingAppointments,
          CONFIRMED: confirmedAppointments,
          CANCELLED: cancelledAppointments,
        },
      },
      generatedAt: new Date().toISOString(),
    };
  }

  /**
   * DELETE /appointments/:id
   * Safe removal of appointment record and associated equipment junction links.
   */
  async remove(id: number): Promise<{ statusCode: number; message: string }> {
    const appointment = await this.findOne(id);

    await this.appointmentRepository.remove(appointment);

    return {
      statusCode: 200,
      message: `Appointment with ID ${id} was successfully deleted.`,
    };
  }
}
