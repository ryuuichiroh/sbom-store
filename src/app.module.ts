import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from './prisma/prisma.module';
import { SbomModule } from './sbom/sbom.module';
import { TagModule } from './tag/tag.module';

@Module({
  imports: [PrismaModule, SbomModule, TagModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
