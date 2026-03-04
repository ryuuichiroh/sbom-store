// Jest setup file for unit tests
// Suppress NestJS Logger output during tests

import { Logger } from '@nestjs/common';

// Mock Logger to suppress console output during tests
Logger.overrideLogger(false);
