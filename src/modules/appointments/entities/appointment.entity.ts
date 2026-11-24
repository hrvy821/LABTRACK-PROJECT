import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  OneToMany,
  JoinColumn,
  Index,
} from 'typeorm';
import { Laboratory } from '../../laboratories/entities/laboratory.entity';
import { User } from '../../users/entities/user.entity';
import { AppointmentEquipment } from './appointment-equipment.entity';

export enum AppointmentStatus {
  PENDING = 'PENDING',
  CONFIRMED = 'CONFIRMED',
  CANCELLED = 'CANCELLED',
}

@Entity('appointments')
@Index('IDX_appointments_lab_date_times', [
  'laboratoryId',
  'appointmentDate',
  'startTime',
  'endTime',
])
export class Appointment {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'int' })
  laboratoryId: number;

  @ManyToOne(() => Laboratory, { onDelete: 'RESTRICT', eager: false })
  @JoinColumn({ name: 'laboratoryId' })
  laboratory: Laboratory;

  @Column({ type: 'varchar', length: 100 })
  requesterName: string;

  @Column({ type: 'varchar', length: 150 })
  requesterEmail: string;

  @Column({ type: 'varchar', length: 10 })
  @Index('IDX_appointments_date')
  appointmentDate: string; // YYYY-MM-DD

  @Column({ type: 'varchar', length: 8 })
  startTime: string; // HH:mm

  @Column({ type: 'varchar', length: 8 })
  endTime: string; // HH:mm

  @Column({ type: 'text' })
  purpose: string;

  @Column({
    type: 'varchar',
    length: 20,
    default: AppointmentStatus.PENDING,
  })
  status: AppointmentStatus;

  @Column({ type: 'int', nullable: true })
  userId: number | null;

  @ManyToOne(() => User, { onDelete: 'SET NULL', nullable: true, eager: false })
  @JoinColumn({ name: 'userId' })
  user: User | null;

  @OneToMany(
    () => AppointmentEquipment,
    (appointmentEquipment) => appointmentEquipment.appointment,
    { cascade: true },
  )
  appointmentEquipments: AppointmentEquipment[];

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
