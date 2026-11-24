import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  UseGuards,
  ParseIntPipe,
  HttpStatus,
  HttpCode,
} from '@nestjs/common';
import { EquipmentService } from './equipment.service';
import { CreateEquipmentDto } from './dto/create-equipment.dto';
import { UpdateEquipmentDto } from './dto/update-equipment.dto';
import { EquipmentAvailabilityStatus } from './entities/equipment.entity';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { UserRole } from '../users/entities/user.entity';

@Controller('equipment')
export class EquipmentController {
  constructor(private readonly equipmentService: EquipmentService) {}

  /**
   * POST /equipment
   * Register new equipment item. Guarded by JWT.
   */
  @Post()
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.CREATED)
  create(@Body() createEquipmentDto: CreateEquipmentDto) {
    return this.equipmentService.create(createEquipmentDto);
  }

  /**
   * GET /equipment
   * Retrieve list of equipment with optional category and status filters.
   */
  @Get()
  findAll(
    @Query('category') category?: string,
    @Query('status') status?: EquipmentAvailabilityStatus,
  ) {
    return this.equipmentService.findAll({ category, status });
  }

  /**
   * GET /equipment/available
   * STATIC ROUTE: Registered physically BEFORE :id to prevent route collision.
   * Returns items where status is AVAILABLE and condition is GOOD.
   */
  @Get('available')
  findAvailable() {
    return this.equipmentService.findAvailable();
  }

  /**
   * GET /equipment/by-laboratory/:laboratoryId
   * STATIC SUB-ROUTE: Registered physically BEFORE :id to prevent route collision.
   * Returns all equipment items stationed in the specified laboratory.
   */
  @Get('by-laboratory/:laboratoryId')
  findByLaboratory(
    @Param('laboratoryId', ParseIntPipe) laboratoryId: number,
  ) {
    return this.equipmentService.findByLaboratory(laboratoryId);
  }

  /**
   * GET /equipment/:id
   * Retrieve single equipment item by ID with joined laboratory facility.
   */
  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.equipmentService.findOne(id);
  }

  /**
   * PATCH /equipment/:id
   * Update equipment details, condition, status, or reassign laboratory. Guarded by JWT.
   */
  @Patch(':id')
  @UseGuards(JwtAuthGuard)
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateEquipmentDto: UpdateEquipmentDto,
  ) {
    return this.equipmentService.update(id, updateEquipmentDto);
  }

  /**
   * DELETE /equipment/:id
   * Remove equipment record. Guarded by JWT + ADMIN role. Safe delete strategy.
   */
  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.equipmentService.remove(id);
  }
}
