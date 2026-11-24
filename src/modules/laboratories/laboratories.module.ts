import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Laboratory } from './entities/laboratory.entity';
import { Appointment } from '../appointments/entities/appointment.entity';
import { LaboratoriesService } from './laboratories.service';
import { LaboratoriesController } from './laboratories.controller';

@Module({
  imports: [TypeOrmModule.forFeature([Laboratory, Appointment])],
  controllers: [LaboratoriesController],
  providers: [LaboratoriesService],
  exports: [LaboratoriesService, TypeOrmModule],
})
export class LaboratoriesModule {}
