import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  OneToMany,
} from 'typeorm';
import { Equipment } from '../../equipment/entities/equipment.entity';
import { Appointment } from '../../appointments/entities/appointment.entity';

export enum LaboratoryStatus {
  AVAILABLE = 'AVAILABLE',
  MAINTENANCE = 'MAINTENANCE',
  INACTIVE = 'INACTIVE',
}

@Entity('laboratories')
export class Laboratory {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', length: 50, unique: true })
  laboratoryCode: string;

  @Column({ type: 'varchar', length: 120 })
  name: string;

  @Column({ type: 'varchar', length: 100 })
  location: string;

  @Column({ type: 'int' })
  capacity: number;

  @Column({ type: 'text', nullable: true })
  description: string;

  @Column({
    type: 'varchar',
    length: 20,
    default: LaboratoryStatus.AVAILABLE,
  })
  status: LaboratoryStatus;

  @OneToMany(() => Equipment, (equipment) => equipment.laboratory)
  equipment?: Equipment[];

  @OneToMany(() => Appointment, (appointment) => appointment.laboratory)
  appointments?: Appointment[];

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
