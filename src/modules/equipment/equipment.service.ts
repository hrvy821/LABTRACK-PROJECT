import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, FindOptionsWhere } from 'typeorm';
import {
  Equipment,
  EquipmentCondition,
  EquipmentAvailabilityStatus,
} from './entities/equipment.entity';
import { Laboratory } from '../laboratories/entities/laboratory.entity';
import { CreateEquipmentDto } from './dto/create-equipment.dto';
import { UpdateEquipmentDto } from './dto/update-equipment.dto';

@Injectable()
export class EquipmentService {
  private readonly logger = new Logger(EquipmentService.name);

  constructor(
    @InjectRepository(Equipment)
    private readonly equipmentRepository: Repository<Equipment>,
    @InjectRepository(Laboratory)
    private readonly laboratoryRepository: Repository<Laboratory>,
  ) {}

  /**
   * Register new equipment item and associate with a laboratory facility.
   * Enforces:
   * 1. Unique assetCode invariant (409 Conflict).
   * 2. Laboratory existence validation (404 Not Found if laboratoryId is invalid).
   * 3. Condition vs Availability invariant (400 Bad Request if damaged/needs repair is marked available).
   */
  async create(createDto: CreateEquipmentDto): Promise<Equipment> {
    const trimmedAssetCode = createDto.assetCode.trim();

    // 1. Unique assetCode invariant check
    const existing = await this.equipmentRepository.findOne({
      where: { assetCode: trimmedAssetCode },
    });

    if (existing) {
      throw new ConflictException(
        `An equipment item with asset code "${trimmedAssetCode}" already exists.`,
      );
    }

    // 2. Validate laboratory foreign key reference if provided
    let laboratory: Laboratory | null = null;
    if (createDto.laboratoryId !== undefined && createDto.laboratoryId !== null) {
      laboratory = await this.laboratoryRepository.findOne({
        where: { id: createDto.laboratoryId },
      });

      if (!laboratory) {
        throw new NotFoundException(
          `Laboratory with ID ${createDto.laboratoryId} not found.`,
        );
      }
    }

    // 3. Physical condition vs availability invariant
    const condition = createDto.condition || EquipmentCondition.GOOD;
    const availabilityStatus =
      createDto.availabilityStatus || EquipmentAvailabilityStatus.AVAILABLE;

    if (
      (condition === EquipmentCondition.DAMAGED ||
        condition === EquipmentCondition.NEEDS_REPAIR) &&
      availabilityStatus === EquipmentAvailabilityStatus.AVAILABLE
    ) {
      throw new BadRequestException(
        `Equipment in condition "${condition}" cannot have availability status "${availabilityStatus}". It must be set to MAINTENANCE or IN_USE.`,
      );
    }

    const equipment = this.equipmentRepository.create({
      ...createDto,
      assetCode: trimmedAssetCode,
      equipmentName: createDto.equipmentName.trim(),
      category: createDto.category.trim(),
      laboratoryId: createDto.laboratoryId ?? null,
      condition,
      availabilityStatus,
      description: createDto.description ?? null,
    });

    const saved = await this.equipmentRepository.save(equipment);
    if (laboratory) {
      saved.laboratory = laboratory;
    }
    return saved;
  }

  /**
   * Retrieve all equipment records with optional category and status filters.
   * Includes joined laboratory facility relation.
   */
  async findAll(filter?: {
    category?: string;
    status?: EquipmentAvailabilityStatus;
  }): Promise<Equipment[]> {
    const where: FindOptionsWhere<Equipment> = {};

    if (filter?.category) {
      where.category = filter.category.trim();
    }
    if (filter?.status) {
      where.availabilityStatus = filter.status;
    }

    return this.equipmentRepository.find({
      where,
      relations: ['laboratory'],
      order: { id: 'ASC' },
    });
  }

  /**
   * Retrieve only available equipment items in GOOD working condition.
   * Excludes items marked damaged, needs repair, in-use, or under maintenance.
   */
  async findAvailable(): Promise<Equipment[]> {
    return this.equipmentRepository.find({
      where: {
        availabilityStatus: EquipmentAvailabilityStatus.AVAILABLE,
        condition: EquipmentCondition.GOOD,
      },
      relations: ['laboratory'],
      order: { id: 'ASC' },
    });
  }

  /**
   * Retrieve all equipment assigned to a specific laboratory facility.
   * Verifies that the laboratory facility exists first (404 if not found).
   */
  async findByLaboratory(laboratoryId: number): Promise<Equipment[]> {
    const laboratory = await this.laboratoryRepository.findOne({
      where: { id: laboratoryId },
    });

    if (!laboratory) {
      throw new NotFoundException(
        `Laboratory with ID ${laboratoryId} not found.`,
      );
    }

    return this.equipmentRepository.find({
      where: { laboratoryId },
      relations: ['laboratory'],
      order: { id: 'ASC' },
    });
  }

  /**
   * Retrieve single equipment record by ID with joined laboratory facility.
   * Throws 404 Not Found if missing.
   */
  async findOne(id: number): Promise<Equipment> {
    const equipment = await this.equipmentRepository.findOne({
      where: { id },
      relations: ['laboratory'],
    });

    if (!equipment) {
      throw new NotFoundException(`Equipment with ID ${id} not found.`);
    }

    return equipment;
  }

  /**
   * Update equipment details, condition, availability, or reassign to another laboratory.
   * Enforces:
   * 1. Unique assetCode invariant against other records (409 Conflict).
   * 2. Laboratory existence validation if reassigning (404 Not Found).
   * 3. Condition vs Availability invariant (400 Bad Request).
   */
  async update(
    id: number,
    updateDto: UpdateEquipmentDto,
  ): Promise<Equipment> {
    const equipment = await this.findOne(id);

    // 1. Uniqueness check if updating assetCode
    if (
      updateDto.assetCode &&
      updateDto.assetCode.trim() !== equipment.assetCode
    ) {
      const trimmedAssetCode = updateDto.assetCode.trim();
      const existing = await this.equipmentRepository.findOne({
        where: { assetCode: trimmedAssetCode },
      });

      if (existing && existing.id !== id) {
        throw new ConflictException(
          `An equipment item with asset code "${trimmedAssetCode}" already exists.`,
        );
      }
      equipment.assetCode = trimmedAssetCode;
    }

    // 2. Validate laboratory foreign key reference if changing
    if (updateDto.laboratoryId !== undefined) {
      if (updateDto.laboratoryId === null) {
        equipment.laboratoryId = null;
        equipment.laboratory = null;
      } else if (updateDto.laboratoryId !== equipment.laboratoryId) {
        const laboratory = await this.laboratoryRepository.findOne({
          where: { id: updateDto.laboratoryId },
        });

        if (!laboratory) {
          throw new NotFoundException(
            `Laboratory with ID ${updateDto.laboratoryId} not found.`,
          );
        }
        equipment.laboratoryId = updateDto.laboratoryId;
        equipment.laboratory = laboratory;
      }
    }

    // 3. Condition vs Availability status consistency check
    const targetCondition = updateDto.condition ?? equipment.condition;
    const targetStatus =
      updateDto.availabilityStatus ?? equipment.availabilityStatus;

    if (
      (targetCondition === EquipmentCondition.DAMAGED ||
        targetCondition === EquipmentCondition.NEEDS_REPAIR) &&
      targetStatus === EquipmentAvailabilityStatus.AVAILABLE
    ) {
      throw new BadRequestException(
        `Equipment in condition "${targetCondition}" cannot have availability status "${targetStatus}".`,
      );
    }

    if (updateDto.equipmentName !== undefined) {
      equipment.equipmentName = updateDto.equipmentName.trim();
    }
    if (updateDto.category !== undefined) {
      equipment.category = updateDto.category.trim();
    }
    if (updateDto.condition !== undefined) {
      equipment.condition = updateDto.condition;
    }
    if (updateDto.availabilityStatus !== undefined) {
      equipment.availabilityStatus = updateDto.availabilityStatus;
    }
    if (updateDto.description !== undefined) {
      equipment.description = updateDto.description;
    }

    return this.equipmentRepository.save(equipment);
  }

  /**
   * Delete equipment record.
   * Safe delete strategy: avoids accidental cascade of relational data.
   */
  async remove(id: number): Promise<{ statusCode: number; message: string }> {
    const equipment = await this.findOne(id);

    await this.equipmentRepository.remove(equipment);

    return {
      statusCode: 200,
      message: `Equipment with ID ${id} (${equipment.assetCode}) was successfully deleted.`,
    };
  }
}
