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
import { LaboratoriesService } from './laboratories.service';
import { CreateLaboratoryDto } from './dto/create-laboratory.dto';
import { UpdateLaboratoryDto } from './dto/update-laboratory.dto';
import { LaboratoryStatus } from './entities/laboratory.entity';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { UserRole } from '../users/entities/user.entity';

@Controller('laboratories')
export class LaboratoriesController {
  constructor(private readonly laboratoriesService: LaboratoriesService) {}

  /**
   * POST /laboratories
   * Create laboratory facility. Guarded by JWT + ADMIN role.
   */
  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @HttpCode(HttpStatus.CREATED)
  create(@Body() createLaboratoryDto: CreateLaboratoryDto) {
    return this.laboratoriesService.create(createLaboratoryDto);
  }

  /**
   * GET /laboratories
   * Retrieve list of laboratories with optional status filter.
   */
  @Get()
  findAll(@Query('status') status?: LaboratoryStatus) {
    return this.laboratoriesService.findAll(status);
  }

  /**
   * GET /laboratories/available
   * STATIC ROUTE: Registered physically BEFORE :id to prevent route collision.
   */
  @Get('available')
  findAvailable() {
    return this.laboratoriesService.findAvailable();
  }

  /**
   * GET /laboratories/:id/appointments
   * List scheduled appointments for a laboratory facility.
   * Registered physically before :id to ensure unambiguous route resolution.
   */
  @Get(':id/appointments')
  @UseGuards(JwtAuthGuard)
  findAppointments(@Param('id', ParseIntPipe) id: number) {
    return this.laboratoriesService.findAppointments(id);
  }

  /**
   * GET /laboratories/:id
   * Retrieve single laboratory details.
   */
  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.laboratoriesService.findOne(id);
  }

  /**
   * PATCH /laboratories/:id
   * Update laboratory details. Guarded by JWT + ADMIN role.
   */
  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateLaboratoryDto: UpdateLaboratoryDto,
  ) {
    return this.laboratoriesService.update(id, updateLaboratoryDto);
  }

  /**
   * DELETE /laboratories/:id
   * Remove laboratory. Guarded by JWT + ADMIN role. Safe delete strategy.
   */
  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.laboratoriesService.remove(id);
  }
}
