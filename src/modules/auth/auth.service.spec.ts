import { Test, TestingModule } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import {
  ConflictException,
  UnauthorizedException,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { AuthService } from './auth.service';
import { UsersService } from '../users/users.service';
import { User, UserRole } from '../users/entities/user.entity';

describe('AuthService Unit Verification', () => {
  let service: AuthService;
  let mockUsersService: any;
  let mockJwtService: any;

  const makeUser = (overrides: Partial<User> = {}): User => {
    const u = new User();
    u.id = 1;
    u.email = 'admin@labtrack.edu';
    u.passwordHash = bcrypt.hashSync('Password123!', 10);
    u.firstName = 'System';
    u.lastName = 'Administrator';
    u.role = UserRole.ADMIN;
    u.department = 'IT Department';
    u.isActive = true;
    u.createdAt = new Date();
    u.updatedAt = new Date();
    return Object.assign(u, overrides);
  };

  beforeEach(async () => {
    mockUsersService = {
      findByEmail: jest.fn(),
      findById: jest.fn(),
      create: jest.fn(),
      updatePasswordHash: jest.fn(),
    };
    mockJwtService = {
      sign: jest.fn().mockReturnValue('mock.jwt.token'),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: UsersService, useValue: mockUsersService },
        { provide: JwtService, useValue: mockJwtService },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  it('should issue a signed JWT and safe user object on valid login', async () => {
    const admin = makeUser();
    mockUsersService.findByEmail.mockResolvedValue(admin);

    const result = await service.login({
      email: 'admin@labtrack.edu',
      password: 'Password123!',
    });

    expect(result.accessToken).toBe('mock.jwt.token');
    expect(result.tokenType).toBe('Bearer');
    expect(result.user.email).toBe('admin@labtrack.edu');
    expect((result.user as any).passwordHash).toBeUndefined();
  });

  it('should reject login with wrong password (401 Unauthorized)', async () => {
    mockUsersService.findByEmail.mockResolvedValue(makeUser());

    await expect(
      service.login({ email: 'admin@labtrack.edu', password: 'WrongPassword!' }),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('should reject login for deactivated account (401 Unauthorized)', async () => {
    mockUsersService.findByEmail.mockResolvedValue(makeUser({ isActive: false }));

    await expect(
      service.login({ email: 'admin@labtrack.edu', password: 'Password123!' }),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('should register a new student account with bcrypt hash and issue JWT', async () => {
    mockUsersService.findByEmail.mockResolvedValue(null);
    mockUsersService.create.mockImplementation(async (data: Partial<User>) =>
      makeUser({
        id: 2,
        email: data.email!,
        passwordHash: data.passwordHash!,
        firstName: data.firstName!,
        lastName: data.lastName!,
        role: UserRole.STUDENT,
        department: data.department!,
      }),
    );

    const result = await service.register({
      email: 'student@cvsu.edu.ph',
      password: 'SecurePass123!',
      firstName: 'Juan',
      lastName: 'Dela Cruz',
      department: 'BSIT',
    });

    expect(result.accessToken).toBe('mock.jwt.token');
    expect(result.user.role).toBe(UserRole.STUDENT);
    expect((result.user as any).passwordHash).toBeUndefined();
    const savedArg = mockUsersService.create.mock.calls[0][0];
    expect(savedArg.passwordHash).not.toBe('SecurePass123!');
    expect(bcrypt.compareSync('SecurePass123!', savedArg.passwordHash)).toBe(true);
  });

  it('should reject duplicate email registration (409 Conflict)', async () => {
    mockUsersService.findByEmail.mockResolvedValue(makeUser());

    await expect(
      service.register({
        email: 'admin@labtrack.edu',
        password: 'SecurePass123!',
        firstName: 'Dup',
        lastName: 'User',
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('should rotate password hash when current password matches', async () => {
    mockUsersService.findById.mockResolvedValue(makeUser());
    mockUsersService.updatePasswordHash.mockResolvedValue(undefined);

    const result = await service.changePassword(1, {
      currentPassword: 'Password123!',
      newPassword: 'NewPassword456!',
    });

    expect(result.statusCode).toBe(200);
    expect(mockUsersService.updatePasswordHash).toHaveBeenCalledTimes(1);
    const [, newHash] = mockUsersService.updatePasswordHash.mock.calls[0];
    expect(bcrypt.compareSync('NewPassword456!', newHash)).toBe(true);
  });

  it('should reject password change when new password matches current password', async () => {
    mockUsersService.findById.mockResolvedValue(makeUser());

    await expect(
      service.changePassword(1, {
        currentPassword: 'Password123!',
        newPassword: 'Password123!',
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('should strip passwordHash on getProfile and throw 404 when missing', async () => {
    mockUsersService.findById.mockResolvedValueOnce(makeUser());
    const profile = await service.getProfile(1);
    expect(profile.email).toBe('admin@labtrack.edu');
    expect((profile as any).passwordHash).toBeUndefined();

    mockUsersService.findById.mockResolvedValueOnce(null);
    await expect(service.getProfile(999)).rejects.toThrow(NotFoundException);
  });
});
