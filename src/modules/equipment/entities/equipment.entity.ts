import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  OneToMany,
  JoinColumn,
} from 'typeorm';
import { Laboratory } from '../../laboratories/entities/laboratory.entity';
import { AppointmentEquipment } from '../../appointments/entities/appointment-equipment.entity';

export enum EquipmentCondition {
  GOOD = 'GOOD',
  NEEDS_REPAIR = 'NEEDS_REPAIR',
  DAMAGED = 'DAMAGED',
}

export enum EquipmentAvailabilityStatus {
  AVAILABLE = 'AVAILABLE',
  IN_USE = 'IN_USE',
  MAINTENANCE = 'MAINTENANCE',
}

@Entity('equipment')
export class Equipment {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', length: 60, unique: true })
  assetCode: string;

  @Column({ type: 'varchar', length: 150 })
  equipmentName: string;

  @Column({ type: 'varchar', length: 80 })
  category: string;

  @Column({ type: 'int', nullable: true })
  laboratoryId: number | null;

  @ManyToOne(() => Laboratory, { onDelete: 'SET NULL', nullable: true, eager: false })
  @JoinColumn({ name: 'laboratoryId' })
  laboratory: Laboratory | null;

  @Column({
    type: 'varchar',
    length: 20,
    default: EquipmentCondition.GOOD,
  })
  condition: EquipmentCondition;

  @Column({
    type: 'varchar',
    length: 20,
    default: EquipmentAvailabilityStatus.AVAILABLE,
  })
  availabilityStatus: EquipmentAvailabilityStatus;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  @OneToMany(
    () => AppointmentEquipment,
    (appointmentEquipment) => appointmentEquipment.equipment,
  )
  appointmentEquipments?: AppointmentEquipment[];

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
