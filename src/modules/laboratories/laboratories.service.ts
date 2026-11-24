import {
  Injectable,
  NotFoundException,
  ConflictException,
  Logger,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In } from 'typeorm';
import { Laboratory, LaboratoryStatus } from './entities/laboratory.entity';
import {
  Appointment,
  AppointmentStatus,
} from '../appointments/entities/appointment.entity';
import { CreateLaboratoryDto } from './dto/create-laboratory.dto';
import { UpdateLaboratoryDto } from './dto/update-laboratory.dto';

@Injectable()
export class LaboratoriesService {
  private readonly logger = new Logger(LaboratoriesService.name);

  constructor(
    @InjectRepository(Laboratory)
    private readonly laboratoryRepository: Repository<Laboratory>,
    @InjectRepository(Appointment)
    private readonly appointmentRepository: Repository<Appointment>,
  ) {}

  /**
   * Create a new laboratory facility.
   * Enforces unique laboratoryCode invariant (HTTP 409 Conflict).
   */
  async create(createDto: CreateLaboratoryDto): Promise<Laboratory> {
    const existing = await this.laboratoryRepository.findOne({
      where: { laboratoryCode: createDto.laboratoryCode.trim() },
    });

    if (existing) {
      throw new ConflictException(
        `A laboratory with code "${createDto.laboratoryCode}" already exists.`,
      );
    }

    const laboratory = this.laboratoryRepository.create({
      ...createDto,
      laboratoryCode: createDto.laboratoryCode.trim(),
      name: createDto.name.trim(),
      location: createDto.location.trim(),
      status: createDto.status || LaboratoryStatus.AVAILABLE,
    });

    return this.laboratoryRepository.save(laboratory);
  }

  /**
   * Retrieve all laboratories with optional status filter.
   */
  async findAll(status?: LaboratoryStatus): Promise<Laboratory[]> {
    if (status) {
      return this.laboratoryRepository.find({
        where: { status },
        order: { id: 'ASC' },
      });
    }
    return this.laboratoryRepository.find({
      order: { id: 'ASC' },
    });
  }

  /**
   * Retrieve only currently available laboratories.
   */
  async findAvailable(): Promise<Laboratory[]> {
    return this.laboratoryRepository.find({
      where: { status: LaboratoryStatus.AVAILABLE },
      order: { id: 'ASC' },
    });
  }

  /**
   * Retrieve single laboratory by ID.
   * Throws 404 Not Found if missing.
   */
  async findOne(id: number): Promise<Laboratory> {
    const laboratory = await this.laboratoryRepository.findOne({
      where: { id },
    });

    if (!laboratory) {
      throw new NotFoundException(`Laboratory with ID ${id} not found.`);
    }

    return laboratory;
  }

  /**
   * Update laboratory details.
   * Enforces unique code constraint against other existing records.
   */
  async update(
    id: number,
    updateDto: UpdateLaboratoryDto,
  ): Promise<Laboratory> {
    const laboratory = await this.findOne(id);

    if (
      updateDto.laboratoryCode &&
      updateDto.laboratoryCode.trim() !== laboratory.laboratoryCode
    ) {
      const existing = await this.laboratoryRepository.findOne({
        where: { laboratoryCode: updateDto.laboratoryCode.trim() },
      });

      if (existing && existing.id !== id) {
        throw new ConflictException(
          `A laboratory with code "${updateDto.laboratoryCode}" already exists.`,
        );
      }
      laboratory.laboratoryCode = updateDto.laboratoryCode.trim();
    }

    if (updateDto.name !== undefined) {
      laboratory.name = updateDto.name.trim();
    }
    if (updateDto.location !== undefined) {
      laboratory.location = updateDto.location.trim();
    }
    if (updateDto.capacity !== undefined) {
      laboratory.capacity = updateDto.capacity;
    }
    if (updateDto.description !== undefined) {
      laboratory.description = updateDto.description;
    }
    if (updateDto.status !== undefined) {
      laboratory.status = updateDto.status;
    }

    return this.laboratoryRepository.save(laboratory);
  }

  /**
   * Retrieve all scheduled appointments for a given laboratory facility.
   * Reserved from Phase 3, now active in Phase 5.
   */
  async findAppointments(id: number): Promise<Appointment[]> {
    await this.findOne(id); // Ensures 404 if lab does not exist

    return this.appointmentRepository.find({
      where: { laboratoryId: id },
      relations: [
        'appointmentEquipments',
        'appointmentEquipments.equipment',
        'user',
      ],
      order: { appointmentDate: 'ASC', startTime: 'ASC' },
    });
  }

  /**
   * Delete laboratory record.
   * Safe delete strategy: avoids silent cascading of historical data.
   * Throws 409 Conflict if active appointments exist.
   */
  async remove(id: number): Promise<{ statusCode: number; message: string }> {
    const laboratory = await this.findOne(id);

    const activeAppointments = await this.appointmentRepository.count({
      where: {
        laboratoryId: id,
        status: In([AppointmentStatus.PENDING, AppointmentStatus.CONFIRMED]),
      },
    });

    if (activeAppointments > 0) {
      throw new ConflictException(
        `Cannot delete laboratory with ID ${id} (${laboratory.laboratoryCode}) because it has active pending or confirmed appointments.`,
      );
    }

    await this.laboratoryRepository.remove(laboratory);

    return {
      statusCode: 200,
      message: `Laboratory with ID ${id} (${laboratory.laboratoryCode}) was successfully deleted.`,
    };
  }
}
