import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcryptjs';
import { User, UserRole } from './entities/user.entity';

@Injectable()
export class UsersService implements OnModuleInit {
  private readonly logger = new Logger(UsersService.name);

  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    private readonly configService: ConfigService,
  ) {}

  async onModuleInit() {
    await this.seedInitialAdmin();
  }

  async findByEmail(email: string): Promise<User | null> {
    return this.userRepository.findOne({
      where: { email: email.toLowerCase().trim() },
    });
  }

  async findById(id: number): Promise<User | null> {
    return this.userRepository.findOne({
      where: { id },
    });
  }

  async create(userData: Partial<User>): Promise<User> {
    const user = this.userRepository.create({
      ...userData,
      email: userData.email?.toLowerCase().trim(),
    });
    return this.userRepository.save(user);
  }

  async updatePasswordHash(userId: number, passwordHash: string): Promise<void> {
    await this.userRepository.update({ id: userId }, { passwordHash });
  }

  /**
   * Idempotent admin seeding using safe environment inputs
   */
  async seedInitialAdmin(): Promise<void> {
    try {
      const adminEmail = (
        this.configService.get<string>('ADMIN_EMAIL') || 'admin@labtrack.edu'
      )
        .toLowerCase()
        .trim();
      const adminPassword =
        this.configService.get<string>('ADMIN_PASSWORD') || 'Password123!';

      const existingAdmin = await this.userRepository.findOne({
        where: { email: adminEmail },
      });

      if (!existingAdmin) {
        const salt = await bcrypt.genSalt(10);
        const passwordHash = await bcrypt.hash(adminPassword, salt);

        const newAdmin = this.userRepository.create({
          email: adminEmail,
          passwordHash,
          firstName: 'System',
          lastName: 'Administrator',
          role: UserRole.ADMIN,
          department: 'IT Department',
          isActive: true,
        });

        await this.userRepository.save(newAdmin);
        this.logger.log(`Seeded default administrator account: ${adminEmail}`);
      } else {
        this.logger.log(`Administrator account already exists: ${adminEmail}`);
      }
    } catch (error) {
      this.logger.warn(
        `Admin seeding deferred or database not yet synchronized: ${error.message}`,
      );
    }
  }
}
