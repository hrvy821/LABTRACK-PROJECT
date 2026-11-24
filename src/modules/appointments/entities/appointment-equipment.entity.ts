import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
  Unique,
} from 'typeorm';
import { Appointment } from './appointment.entity';
import { Equipment } from '../../equipment/entities/equipment.entity';

@Entity('appointment_equipment')
@Unique('UQ_appointment_equipment', ['appointmentId', 'equipmentId'])
export class AppointmentEquipment {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'int' })
  appointmentId: number;

  @ManyToOne(
    () => Appointment,
    (appointment) => appointment.appointmentEquipments,
    { onDelete: 'CASCADE' },
  )
  @JoinColumn({ name: 'appointmentId' })
  appointment: Appointment;

  @Column({ type: 'int' })
  equipmentId: number;

  @ManyToOne(() => Equipment, { onDelete: 'RESTRICT', eager: false })
  @JoinColumn({ name: 'equipmentId' })
  equipment: Equipment;

  @CreateDateColumn()
  createdAt: Date;
}
