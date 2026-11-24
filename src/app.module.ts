import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import configuration, { DatabaseConfig } from './config/configuration';
import { HealthModule } from './health/health.module';
import { UsersModule } from './modules/users/users.module';
import { AuthModule } from './modules/auth/auth.module';
import { LaboratoriesModule } from './modules/laboratories/laboratories.module';
import { EquipmentModule } from './modules/equipment/equipment.module';
import { AppointmentsModule } from './modules/appointments/appointments.module';
import { User } from './modules/users/entities/user.entity';
import { Laboratory } from './modules/laboratories/entities/laboratory.entity';
import { Equipment } from './modules/equipment/entities/equipment.entity';
import { Appointment } from './modules/appointments/entities/appointment.entity';
import { AppointmentEquipment } from './modules/appointments/entities/appointment-equipment.entity';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [configuration],
    }),
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        const db = configService.get<DatabaseConfig>('database');
        return {
          type: 'mysql',
          host: db.host,
          port: db.port,
          username: db.username,
          password: db.password,
          database: db.database,
          entities: [
            User,
            Laboratory,
            Equipment,
            Appointment,
            AppointmentEquipment,
          ],
          autoLoadEntities: true,
          synchronize: db.synchronize,
          logging: db.logging,
        };
      },
    }),
    HealthModule,
    UsersModule,
    AuthModule,
    LaboratoriesModule,
    EquipmentModule,
    AppointmentsModule,
  ],
})
export class AppModule {}
