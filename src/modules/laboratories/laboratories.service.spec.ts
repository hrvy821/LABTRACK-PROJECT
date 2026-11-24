import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { LaboratoriesService } from './laboratories.service';
import { Laboratory, LaboratoryStatus } from './entities/laboratory.entity';
import {
  Appointment,
  AppointmentStatus,
} from '../appointments/entities/appointment.entity';

describe('LaboratoriesService Unit Verification', () => {
  let service: LaboratoriesService;
  let mockRepo: any;
  let mockAppointmentRepo: any;

  const mockLaboratory: Laboratory = {
    id: 1,
    laboratoryCode: 'COMLAB-1',
    name: 'Computer Laboratory 1',
    location: 'IT Building Room 302',
    capacity: 40,
    description: 'Primary computing facility',
    status: LaboratoryStatus.AVAILABLE,
    equipment: [],
    appointments: [],
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const mockAppointment: Partial<Appointment> = {
    id: 1,
    laboratoryId: 1,
    requesterName: 'Juan Dela Cruz',
    requesterEmail: 'juan@csu.edu.ph',
    appointmentDate: '2026-10-20',
    startTime: '09:00',
    endTime: '11:00',
    purpose: 'ITEC 116 Class Demo',
    status: AppointmentStatus.CONFIRMED,
  };

  beforeEach(async () => {
    mockRepo = {
      findOne: jest.fn(),
      find: jest.fn(),
      create: jest.fn((dto) => ({ id: 1, ...dto })),
      save: jest.fn((entity) => Promise.resolve(entity)),
      remove: jest.fn((entity) => Promise.resolve(entity)),
    };

    mockAppointmentRepo = {
      find: jest.fn(),
      count: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        LaboratoriesService,
        {
          provide: getRepositoryToken(Laboratory),
          useValue: mockRepo,
        },
        {
          provide: getRepositoryToken(Appointment),
          useValue: mockAppointmentRepo,
        },
      ],
    }).compile();

    service = module.get<LaboratoriesService>(LaboratoriesService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    it('should create and return a laboratory when code is unique', async () => {
      mockRepo.findOne.mockResolvedValue(null);

      const result = await service.create({
        laboratoryCode: 'COMLAB-1',
        name: 'Computer Laboratory 1',
        location: 'IT Building Room 302',
        capacity: 40,
        description: 'Primary computing facility',
      });

      expect(mockRepo.findOne).toHaveBeenCalledWith({
        where: { laboratoryCode: 'COMLAB-1' },
      });
      expect(result.laboratoryCode).toBe('COMLAB-1');
    });

    it('should throw ConflictException (409) if laboratoryCode already exists', async () => {
      mockRepo.findOne.mockResolvedValue(mockLaboratory);

      await expect(
        service.create({
          laboratoryCode: 'COMLAB-1',
          name: 'Computer Laboratory 1',
          location: 'IT Building Room 302',
          capacity: 40,
        }),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('findAvailable', () => {
    it('should query only laboratories with status AVAILABLE', async () => {
      mockRepo.find.mockResolvedValue([mockLaboratory]);

      const result = await service.findAvailable();

      expect(mockRepo.find).toHaveBeenCalledWith({
        where: { status: LaboratoryStatus.AVAILABLE },
        order: { id: 'ASC' },
      });
      expect(result).toEqual([mockLaboratory]);
    });
  });

  describe('findOne', () => {
    it('should return laboratory when found by id', async () => {
      mockRepo.findOne.mockResolvedValue(mockLaboratory);

      const result = await service.findOne(1);
      expect(result).toEqual(mockLaboratory);
    });

    it('should throw NotFoundException (404) when laboratory id does not exist', async () => {
      mockRepo.findOne.mockResolvedValue(null);

      await expect(service.findOne(999)).rejects.toThrow(NotFoundException);
    });
  });

  describe('findAppointments', () => {
    it('should return scheduled appointments for an existing laboratory', async () => {
      mockRepo.findOne.mockResolvedValue(mockLaboratory);
      mockAppointmentRepo.find.mockResolvedValue([mockAppointment]);

      const result = await service.findAppointments(1);
      expect(mockAppointmentRepo.find).toHaveBeenCalledWith({
        where: { laboratoryId: 1 },
        relations: [
          'appointmentEquipments',
          'appointmentEquipments.equipment',
          'user',
        ],
        order: { appointmentDate: 'ASC', startTime: 'ASC' },
      });
      expect(result).toEqual([mockAppointment]);
    });

    it('should throw NotFoundException (404) when laboratory does not exist', async () => {
      mockRepo.findOne.mockResolvedValue(null);

      await expect(service.findAppointments(999)).rejects.toThrow(NotFoundException);
    });
  });

  describe('update', () => {
    it('should update and return laboratory', async () => {
      mockRepo.findOne.mockResolvedValueOnce(mockLaboratory);
      mockRepo.save.mockResolvedValue({ ...mockLaboratory, capacity: 45 });

      const result = await service.update(1, { capacity: 45 });
      expect(result.capacity).toBe(45);
    });

    it('should throw ConflictException (409) if updated code collides with another lab', async () => {
      mockRepo.findOne
        .mockResolvedValueOnce(mockLaboratory)
        .mockResolvedValueOnce({ ...mockLaboratory, id: 2 });

      await expect(
        service.update(1, { laboratoryCode: 'COLLISION-CODE' }),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('remove', () => {
    it('should remove laboratory when no active appointments exist', async () => {
      mockRepo.findOne.mockResolvedValue(mockLaboratory);
      mockAppointmentRepo.count.mockResolvedValue(0);

      const result = await service.remove(1);
      expect(mockRepo.remove).toHaveBeenCalledWith(mockLaboratory);
      expect(result.statusCode).toBe(200);
    });

    it('should throw ConflictException (409) when active appointments exist', async () => {
      mockRepo.findOne.mockResolvedValue(mockLaboratory);
      mockAppointmentRepo.count.mockResolvedValue(2);

      await expect(service.remove(1)).rejects.toThrow(ConflictException);
    });
  });
});
