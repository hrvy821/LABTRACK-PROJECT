import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { AppointmentsService } from './appointments.service';
import { Appointment, AppointmentStatus } from './entities/appointment.entity';
import { AppointmentEquipment } from './entities/appointment-equipment.entity';
import {
  Laboratory,
  LaboratoryStatus,
} from '../laboratories/entities/laboratory.entity';
import {
  Equipment,
  EquipmentCondition,
  EquipmentAvailabilityStatus,
} from '../equipment/entities/equipment.entity';

describe('AppointmentsService Unit & Conflict Engine Verification', () => {
  let service: AppointmentsService;
  let mockAppointmentRepo: any;
  let mockAppointmentEquipmentRepo: any;
  let mockLaboratoryRepo: any;
  let mockEquipmentRepo: any;
  let mockDataSource: any;
  let mockQueryRunner: any;

  const mockLab: Laboratory = {
    id: 1,
    laboratoryCode: 'COMLAB-1',
    name: 'Computer Laboratory 1',
    location: 'Room 302',
    capacity: 40,
    description: 'Main Lab',
    status: LaboratoryStatus.AVAILABLE,
    equipment: [],
    appointments: [],
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const mockEq: Equipment = {
    id: 1,
    assetCode: 'EQ-001',
    equipmentName: 'Cisco Router',
    category: 'Networking',
    laboratoryId: 1,
    laboratory: mockLab,
    condition: EquipmentCondition.GOOD,
    availabilityStatus: EquipmentAvailabilityStatus.AVAILABLE,
    description: 'Core router',
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const existingAppointment: Appointment = {
    id: 1,
    laboratoryId: 1,
    laboratory: mockLab,
    requesterName: 'Alice Santos',
    requesterEmail: 'alice@csu.edu.ph',
    appointmentDate: '2026-10-20',
    startTime: '09:00',
    endTime: '11:00',
    purpose: 'Lecture Demo',
    status: AppointmentStatus.CONFIRMED,
    userId: 1,
    user: null,
    appointmentEquipments: [],
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(async () => {
    mockAppointmentRepo = {
      findOne: jest.fn(),
      find: jest.fn(),
      create: jest.fn((dto) => ({ id: 1, ...dto })),
      save: jest.fn((entity) => Promise.resolve(entity)),
      remove: jest.fn((entity) => Promise.resolve(entity)),
      createQueryBuilder: jest.fn(),
    };

    mockAppointmentEquipmentRepo = {
      findOne: jest.fn(),
      find: jest.fn(),
      create: jest.fn((dto) => ({ id: 1, ...dto })),
      save: jest.fn((entity) => Promise.resolve(entity)),
      remove: jest.fn((entity) => Promise.resolve(entity)),
    };

    mockLaboratoryRepo = {
      findOne: jest.fn(),
      find: jest.fn(),
    };

    mockEquipmentRepo = {
      findOne: jest.fn(),
      find: jest.fn(),
    };

    mockQueryRunner = {
      connect: jest.fn().mockResolvedValue(undefined),
      startTransaction: jest.fn().mockResolvedValue(undefined),
      commitTransaction: jest.fn().mockResolvedValue(undefined),
      rollbackTransaction: jest.fn().mockResolvedValue(undefined),
      release: jest.fn().mockResolvedValue(undefined),
      manager: {
        findOne: jest.fn(),
        create: jest.fn((entityClass, dto) => ({ id: 1, ...dto })),
        save: jest.fn((entity) => Promise.resolve(entity)),
        createQueryBuilder: jest.fn(),
      },
    };

    mockDataSource = {
      createQueryRunner: jest.fn().mockReturnValue(mockQueryRunner),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AppointmentsService,
        {
          provide: getRepositoryToken(Appointment),
          useValue: mockAppointmentRepo,
        },
        {
          provide: getRepositoryToken(AppointmentEquipment),
          useValue: mockAppointmentEquipmentRepo,
        },
        {
          provide: getRepositoryToken(Laboratory),
          useValue: mockLaboratoryRepo,
        },
        {
          provide: getRepositoryToken(Equipment),
          useValue: mockEquipmentRepo,
        },
        {
          provide: DataSource,
          useValue: mockDataSource,
        },
      ],
    }).compile();

    service = module.get<AppointmentsService>(AppointmentsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create - Time and Facility Invariants', () => {
    it('should throw BadRequestException (400) if startTime >= endTime', async () => {
      await expect(
        service.create({
          laboratoryId: 1,
          requesterName: 'Alice',
          requesterEmail: 'alice@csu.edu.ph',
          appointmentDate: '2026-10-20',
          startTime: '11:00',
          endTime: '09:00', // Invalid time window
          purpose: 'Lab test',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw NotFoundException (404) if laboratory does not exist', async () => {
      mockLaboratoryRepo.findOne.mockResolvedValue(null);

      await expect(
        service.create({
          laboratoryId: 999,
          requesterName: 'Alice',
          requesterEmail: 'alice@csu.edu.ph',
          appointmentDate: '2026-10-20',
          startTime: '09:00',
          endTime: '11:00',
          purpose: 'Lab test',
        }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException (400) if laboratory is in MAINTENANCE status', async () => {
      mockLaboratoryRepo.findOne.mockResolvedValue({
        ...mockLab,
        status: LaboratoryStatus.MAINTENANCE,
      });

      await expect(
        service.create({
          laboratoryId: 1,
          requesterName: 'Alice',
          requesterEmail: 'alice@csu.edu.ph',
          appointmentDate: '2026-10-20',
          startTime: '09:00',
          endTime: '11:00',
          purpose: 'Lab test',
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('create - Schedule Collision Overlap Engine', () => {
    it('should succeed for adjacent non-overlapping bookings (e.g. 11:00 to 13:00 when existing is 09:00 to 11:00)', async () => {
      mockLaboratoryRepo.findOne.mockResolvedValue(mockLab);

      const qb: any = {
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        getOne: jest.fn().mockResolvedValue(null), // No conflict found
      };
      mockQueryRunner.manager.createQueryBuilder.mockReturnValue(qb);

      const result = await service.create({
        laboratoryId: 1,
        requesterName: 'Bob',
        requesterEmail: 'bob@csu.edu.ph',
        appointmentDate: '2026-10-20',
        startTime: '11:00',
        endTime: '13:00',
        purpose: 'Consecutive Lab Session',
      });

      expect(mockQueryRunner.commitTransaction).toHaveBeenCalled();
      expect(result.startTime).toBe('11:00');
    });

    it('should throw ConflictException (409) when schedule overlaps with an active appointment', async () => {
      mockLaboratoryRepo.findOne.mockResolvedValue(mockLab);

      const qb: any = {
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        getOne: jest.fn().mockResolvedValue(existingAppointment), // Overlapping collision
      };
      mockQueryRunner.manager.createQueryBuilder.mockReturnValue(qb);

      await expect(
        service.create({
          laboratoryId: 1,
          requesterName: 'Charlie',
          requesterEmail: 'charlie@csu.edu.ph',
          appointmentDate: '2026-10-20',
          startTime: '10:00', // Overlaps with 09:00-11:00
          endTime: '12:00',
          purpose: 'Overlapping reservation',
        }),
      ).rejects.toThrow(ConflictException);

      expect(mockQueryRunner.rollbackTransaction).toHaveBeenCalled();
    });
  });

  describe('create - Equipment Reservation Invariants & Concurrency', () => {
    it('should throw BadRequestException (400) if equipment is DAMAGED', async () => {
      mockLaboratoryRepo.findOne.mockResolvedValue(mockLab);

      const roomQb: any = {
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        getOne: jest.fn().mockResolvedValue(null),
      };
      mockQueryRunner.manager.createQueryBuilder.mockReturnValue(roomQb);

      mockQueryRunner.manager.findOne.mockResolvedValue({
        ...mockEq,
        condition: EquipmentCondition.DAMAGED,
      });

      await expect(
        service.create({
          laboratoryId: 1,
          requesterName: 'Alice',
          requesterEmail: 'alice@csu.edu.ph',
          appointmentDate: '2026-10-20',
          startTime: '09:00',
          endTime: '11:00',
          purpose: 'Lab test',
          equipmentIds: [1],
        }),
      ).rejects.toThrow(BadRequestException);

      expect(mockQueryRunner.rollbackTransaction).toHaveBeenCalled();
    });

    it('should throw BadRequestException (400) if equipment belongs to another laboratory', async () => {
      mockLaboratoryRepo.findOne.mockResolvedValue(mockLab);

      const roomQb: any = {
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        getOne: jest.fn().mockResolvedValue(null),
      };
      mockQueryRunner.manager.createQueryBuilder.mockReturnValue(roomQb);

      mockQueryRunner.manager.findOne.mockResolvedValue({
        ...mockEq,
        laboratoryId: 2, // Belongs to Lab 2, but requesting for Lab 1
      });

      await expect(
        service.create({
          laboratoryId: 1,
          requesterName: 'Alice',
          requesterEmail: 'alice@csu.edu.ph',
          appointmentDate: '2026-10-20',
          startTime: '09:00',
          endTime: '11:00',
          purpose: 'Lab test',
          equipmentIds: [1],
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw ConflictException (409) if equipment is double-booked for the same time', async () => {
      mockLaboratoryRepo.findOne.mockResolvedValue(mockLab);

      let callCount = 0;
      mockQueryRunner.manager.createQueryBuilder.mockImplementation(() => {
        callCount++;
        if (callCount === 1) {
          // Room query: no conflict
          return {
            where: jest.fn().mockReturnThis(),
            andWhere: jest.fn().mockReturnThis(),
            getOne: jest.fn().mockResolvedValue(null),
          };
        }
        // Equipment conflict query: equipment collision found!
        return {
          innerJoinAndSelect: jest.fn().mockReturnThis(),
          where: jest.fn().mockReturnThis(),
          andWhere: jest.fn().mockReturnThis(),
          getOne: jest.fn().mockResolvedValue({
            id: 1,
            appointment: existingAppointment,
            equipment: mockEq,
          }),
        };
      });

      mockQueryRunner.manager.findOne.mockResolvedValue(mockEq);

      await expect(
        service.create({
          laboratoryId: 1,
          requesterName: 'Alice',
          requesterEmail: 'alice@csu.edu.ph',
          appointmentDate: '2026-10-20',
          startTime: '09:00',
          endTime: '11:00',
          purpose: 'Lab test',
          equipmentIds: [1],
        }),
      ).rejects.toThrow(ConflictException);

      expect(mockQueryRunner.rollbackTransaction).toHaveBeenCalled();
    });
  });

  describe('findByDate', () => {
    it('should throw BadRequestException (400) if date format is invalid', async () => {
      await expect(service.findByDate('invalid-date')).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should query appointments by date when format is valid', async () => {
      const qb: any = {
        leftJoinAndSelect: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        addOrderBy: jest.fn().mockReturnThis(),
        getMany: jest.fn().mockResolvedValue([existingAppointment]),
      };
      mockAppointmentRepo.createQueryBuilder.mockReturnValue(qb);

      const result = await service.findByDate('2026-10-20');
      expect(result).toEqual([existingAppointment]);
    });
  });

  describe('findByLaboratory', () => {
    it('should throw NotFoundException (404) if laboratory does not exist', async () => {
      mockLaboratoryRepo.findOne.mockResolvedValue(null);

      await expect(service.findByLaboratory(999)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('Status Lifecycle: confirm & cancel', () => {
    it('should transition PENDING to CONFIRMED', async () => {
      mockAppointmentRepo.findOne.mockResolvedValue({
        ...existingAppointment,
        status: AppointmentStatus.PENDING,
      });

      const result = await service.confirm(1);
      expect(result.status).toBe(AppointmentStatus.CONFIRMED);
    });

    it('should throw BadRequestException (400) if already CONFIRMED', async () => {
      mockAppointmentRepo.findOne.mockResolvedValue({
        ...existingAppointment,
        status: AppointmentStatus.CONFIRMED,
      });

      await expect(service.confirm(1)).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException (400) if trying to confirm a CANCELLED appointment', async () => {
      mockAppointmentRepo.findOne.mockResolvedValue({
        ...existingAppointment,
        status: AppointmentStatus.CANCELLED,
      });

      await expect(service.confirm(1)).rejects.toThrow(BadRequestException);
    });

    it('should transition to CANCELLED and free the appointment slot', async () => {
      mockAppointmentRepo.findOne.mockResolvedValue(existingAppointment);

      const result = await service.cancel(1);
      expect(result.status).toBe(AppointmentStatus.CANCELLED);
    });

    it('should throw BadRequestException (400) if trying to cancel an already CANCELLED appointment', async () => {
      mockAppointmentRepo.findOne.mockResolvedValue({
        ...existingAppointment,
        status: AppointmentStatus.CANCELLED,
      });

      await expect(service.cancel(1)).rejects.toThrow(BadRequestException);
    });
  });

  describe('remove', () => {
    it('should safely delete appointment and return success message', async () => {
      mockAppointmentRepo.findOne.mockResolvedValue(existingAppointment);

      const result = await service.remove(1);
      expect(mockAppointmentRepo.remove).toHaveBeenCalledWith(existingAppointment);
      expect(result.statusCode).toBe(200);
    });
  });
});
