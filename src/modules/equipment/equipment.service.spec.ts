import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import {
  ConflictException,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { EquipmentService } from './equipment.service';
import {
  Equipment,
  EquipmentCondition,
  EquipmentAvailabilityStatus,
} from './entities/equipment.entity';
import { Laboratory, LaboratoryStatus } from '../laboratories/entities/laboratory.entity';

describe('EquipmentService Unit Verification', () => {
  let service: EquipmentService;
  let mockEquipmentRepo: any;
  let mockLabRepo: any;

  const mockLaboratory: Laboratory = {
    id: 1,
    laboratoryCode: 'COMLAB-1',
    name: 'Computer Laboratory 1',
    location: 'IT Building Room 302',
    capacity: 40,
    description: 'Primary computing facility',
    status: LaboratoryStatus.AVAILABLE,
    equipment: [],
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const mockEquipment: Equipment = {
    id: 1,
    assetCode: 'EQ-2026-001',
    equipmentName: 'Cisco Catalyst 2960 Switch',
    category: 'Networking',
    laboratoryId: 1,
    laboratory: mockLaboratory,
    condition: EquipmentCondition.GOOD,
    availabilityStatus: EquipmentAvailabilityStatus.AVAILABLE,
    description: '24-port managed switch',
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(async () => {
    mockEquipmentRepo = {
      findOne: jest.fn(),
      find: jest.fn(),
      create: jest.fn((dto) => ({ id: 1, ...dto })),
      save: jest.fn((entity) => Promise.resolve(entity)),
      remove: jest.fn((entity) => Promise.resolve(entity)),
    };

    mockLabRepo = {
      findOne: jest.fn(),
      find: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EquipmentService,
        {
          provide: getRepositoryToken(Equipment),
          useValue: mockEquipmentRepo,
        },
        {
          provide: getRepositoryToken(Laboratory),
          useValue: mockLabRepo,
        },
      ],
    }).compile();

    service = module.get<EquipmentService>(EquipmentService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    it('should create and return equipment when assetCode is unique and lab exists', async () => {
      mockEquipmentRepo.findOne.mockResolvedValue(null);
      mockLabRepo.findOne.mockResolvedValue(mockLaboratory);

      const result = await service.create({
        assetCode: 'EQ-2026-001',
        equipmentName: 'Cisco Catalyst 2960 Switch',
        category: 'Networking',
        laboratoryId: 1,
        condition: EquipmentCondition.GOOD,
        availabilityStatus: EquipmentAvailabilityStatus.AVAILABLE,
      });

      expect(mockEquipmentRepo.findOne).toHaveBeenCalledWith({
        where: { assetCode: 'EQ-2026-001' },
      });
      expect(mockLabRepo.findOne).toHaveBeenCalledWith({
        where: { id: 1 },
      });
      expect(result.assetCode).toBe('EQ-2026-001');
      expect(result.laboratory).toEqual(mockLaboratory);
    });

    it('should throw ConflictException (409) if assetCode already exists', async () => {
      mockEquipmentRepo.findOne.mockResolvedValue(mockEquipment);

      await expect(
        service.create({
          assetCode: 'EQ-2026-001',
          equipmentName: 'Duplicate Item',
          category: 'Networking',
        }),
      ).rejects.toThrow(ConflictException);
    });

    it('should throw NotFoundException (404) if referenced laboratory does not exist', async () => {
      mockEquipmentRepo.findOne.mockResolvedValue(null);
      mockLabRepo.findOne.mockResolvedValue(null);

      await expect(
        service.create({
          assetCode: 'EQ-2026-002',
          equipmentName: 'Workstation PC',
          category: 'Computers',
          laboratoryId: 999,
        }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException (400) if condition is DAMAGED and availabilityStatus is AVAILABLE', async () => {
      mockEquipmentRepo.findOne.mockResolvedValue(null);

      await expect(
        service.create({
          assetCode: 'EQ-2026-003',
          equipmentName: 'Broken Monitor',
          category: 'Monitors',
          condition: EquipmentCondition.DAMAGED,
          availabilityStatus: EquipmentAvailabilityStatus.AVAILABLE,
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException (400) if condition is NEEDS_REPAIR and availabilityStatus is AVAILABLE', async () => {
      mockEquipmentRepo.findOne.mockResolvedValue(null);

      await expect(
        service.create({
          assetCode: 'EQ-2026-004',
          equipmentName: 'Faulty Projector',
          category: 'Projectors',
          condition: EquipmentCondition.NEEDS_REPAIR,
          availabilityStatus: EquipmentAvailabilityStatus.AVAILABLE,
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('findAll', () => {
    it('should return all equipment with joined relations', async () => {
      mockEquipmentRepo.find.mockResolvedValue([mockEquipment]);

      const result = await service.findAll();
      expect(mockEquipmentRepo.find).toHaveBeenCalledWith({
        where: {},
        relations: ['laboratory'],
        order: { id: 'ASC' },
      });
      expect(result).toEqual([mockEquipment]);
    });

    it('should apply category and status query filters', async () => {
      mockEquipmentRepo.find.mockResolvedValue([mockEquipment]);

      await service.findAll({
        category: 'Networking',
        status: EquipmentAvailabilityStatus.AVAILABLE,
      });

      expect(mockEquipmentRepo.find).toHaveBeenCalledWith({
        where: {
          category: 'Networking',
          availabilityStatus: EquipmentAvailabilityStatus.AVAILABLE,
        },
        relations: ['laboratory'],
        order: { id: 'ASC' },
      });
    });
  });

  describe('findAvailable', () => {
    it('should query only equipment where status is AVAILABLE and condition is GOOD', async () => {
      mockEquipmentRepo.find.mockResolvedValue([mockEquipment]);

      const result = await service.findAvailable();
      expect(mockEquipmentRepo.find).toHaveBeenCalledWith({
        where: {
          availabilityStatus: EquipmentAvailabilityStatus.AVAILABLE,
          condition: EquipmentCondition.GOOD,
        },
        relations: ['laboratory'],
        order: { id: 'ASC' },
      });
      expect(result).toEqual([mockEquipment]);
    });
  });

  describe('findByLaboratory', () => {
    it('should return equipment when laboratory exists', async () => {
      mockLabRepo.findOne.mockResolvedValue(mockLaboratory);
      mockEquipmentRepo.find.mockResolvedValue([mockEquipment]);

      const result = await service.findByLaboratory(1);
      expect(mockLabRepo.findOne).toHaveBeenCalledWith({ where: { id: 1 } });
      expect(mockEquipmentRepo.find).toHaveBeenCalledWith({
        where: { laboratoryId: 1 },
        relations: ['laboratory'],
        order: { id: 'ASC' },
      });
      expect(result).toEqual([mockEquipment]);
    });

    it('should throw NotFoundException (404) if laboratory does not exist', async () => {
      mockLabRepo.findOne.mockResolvedValue(null);

      await expect(service.findByLaboratory(999)).rejects.toThrow(NotFoundException);
    });
  });

  describe('findOne', () => {
    it('should return equipment when found by id', async () => {
      mockEquipmentRepo.findOne.mockResolvedValue(mockEquipment);

      const result = await service.findOne(1);
      expect(mockEquipmentRepo.findOne).toHaveBeenCalledWith({
        where: { id: 1 },
        relations: ['laboratory'],
      });
      expect(result).toEqual(mockEquipment);
    });

    it('should throw NotFoundException (404) if equipment is missing', async () => {
      mockEquipmentRepo.findOne.mockResolvedValue(null);

      await expect(service.findOne(999)).rejects.toThrow(NotFoundException);
    });
  });

  describe('update', () => {
    it('should update equipment successfully', async () => {
      mockEquipmentRepo.findOne.mockResolvedValueOnce(mockEquipment);
      mockEquipmentRepo.save.mockResolvedValue({
        ...mockEquipment,
        equipmentName: 'Updated Name',
      });

      const result = await service.update(1, { equipmentName: 'Updated Name' });
      expect(result.equipmentName).toBe('Updated Name');
    });

    it('should throw ConflictException (409) if updated assetCode collides with another item', async () => {
      mockEquipmentRepo.findOne
        .mockResolvedValueOnce(mockEquipment) // findOne(1)
        .mockResolvedValueOnce({ ...mockEquipment, id: 2 }); // collision check

      await expect(
        service.update(1, { assetCode: 'COLLIDING-CODE' }),
      ).rejects.toThrow(ConflictException);
    });

    it('should throw NotFoundException (404) if reassigned to non-existent lab', async () => {
      mockEquipmentRepo.findOne.mockResolvedValueOnce(mockEquipment);
      mockLabRepo.findOne.mockResolvedValue(null);

      await expect(
        service.update(1, { laboratoryId: 999 }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException (400) if updated condition is DAMAGED while status is AVAILABLE', async () => {
      mockEquipmentRepo.findOne.mockResolvedValueOnce(mockEquipment);

      await expect(
        service.update(1, { condition: EquipmentCondition.DAMAGED }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('remove', () => {
    it('should delete equipment and return success message', async () => {
      mockEquipmentRepo.findOne.mockResolvedValue(mockEquipment);

      const result = await service.remove(1);
      expect(mockEquipmentRepo.remove).toHaveBeenCalledWith(mockEquipment);
      expect(result.statusCode).toBe(200);
    });
  });
});
