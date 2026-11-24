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
import { AppointmentsService } from './appointments.service';
import { CreateAppointmentDto } from './dto/create-appointment.dto';
import { UpdateAppointmentDto } from './dto/update-appointment.dto';
import { AppointmentStatus } from './entities/appointment.entity';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AuthenticatedUser } from '../auth/strategies/jwt.strategy';

@Controller('appointments')
export class AppointmentsController {
  constructor(private readonly appointmentsService: AppointmentsService) {}

  /**
   * POST /appointments
   * Book a laboratory appointment with optional equipment reservations.
   * Guarded by JWT authentication; links authenticated userId FK in MySQL.
   */
  @Post()
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.CREATED)
  create(
    @Body() createAppointmentDto: CreateAppointmentDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.appointmentsService.create(createAppointmentDto, user?.userId);
  }

  /**
   * GET /appointments
   * List appointments with optional query filters: laboratoryId, status, date.
   */
  @Get()
  findAll(
    @Query('laboratoryId') laboratoryId?: string,
    @Query('status') status?: AppointmentStatus,
    @Query('date') date?: string,
  ) {
    const labId = laboratoryId ? parseInt(laboratoryId, 10) : undefined;
    return this.appointmentsService.findAll({
      laboratoryId: labId,
      status,
      date,
    });
  }

  /**
   * GET /appointments/summary
   * STATIC ROUTE: Registered physically BEFORE :id to prevent route collision.
   * Operational summary of laboratory facilities, equipment, and appointment states.
   */
  @Get('summary')
  @UseGuards(JwtAuthGuard)
  getSummary() {
    return this.appointmentsService.getSummary();
  }

  /**
   * GET /appointments/by-date
   * STATIC ROUTE: Registered physically BEFORE :id to prevent route collision.
   * Query appointments for a specific calendar date (YYYY-MM-DD).
   */
  @Get('by-date')
  findByDate(@Query('date') date: string) {
    return this.appointmentsService.findByDate(date);
  }

  /**
   * GET /appointments/by-laboratory/:laboratoryId
   * STATIC SUB-ROUTE: Registered physically BEFORE :id to prevent route collision.
   * Query appointments assigned to a specific laboratory facility.
   */
  @Get('by-laboratory/:laboratoryId')
  findByLaboratory(
    @Param('laboratoryId', ParseIntPipe) laboratoryId: number,
  ) {
    return this.appointmentsService.findByLaboratory(laboratoryId);
  }

  /**
   * GET /appointments/:id
   * Retrieve single appointment by ID with joined laboratory and reserved equipment.
   */
  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.appointmentsService.findOne(id);
  }

  /**
   * PATCH /appointments/:id
   * Update appointment details. Guarded by JWT.
   */
  @Patch(':id')
  @UseGuards(JwtAuthGuard)
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateAppointmentDto: UpdateAppointmentDto,
  ) {
    return this.appointmentsService.update(id, updateAppointmentDto);
  }

  /**
   * PATCH /appointments/:id/confirm
   * Status lifecycle transition: PENDING -> CONFIRMED. Guarded by JWT.
   */
  @Patch(':id/confirm')
  @UseGuards(JwtAuthGuard)
  confirm(@Param('id', ParseIntPipe) id: number) {
    return this.appointmentsService.confirm(id);
  }

  /**
   * PATCH /appointments/:id/cancel
   * Status lifecycle transition: PENDING or CONFIRMED -> CANCELLED. Guarded by JWT.
   * Releases laboratory and equipment capacity immediately.
   */
  @Patch(':id/cancel')
  @UseGuards(JwtAuthGuard)
  cancel(@Param('id', ParseIntPipe) id: number) {
    return this.appointmentsService.cancel(id);
  }

  /**
   * DELETE /appointments/:id
   * Remove appointment record and cascade junction data. Guarded by JWT.
   */
  @Delete(':id')
  @UseGuards(JwtAuthGuard)
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.appointmentsService.remove(id);
  }
}
