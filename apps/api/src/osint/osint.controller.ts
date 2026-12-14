import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { WorkspaceGuard } from '../common/guards/workspace.guard';
import { RbacGuard } from '../common/guards/rbac.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { OsintService } from './osint.service';
import {
  CreateSourceRegistryDto,
  QuerySourceRegistryDto,
  UpdateSourceRegistryDto,
} from './dto/source-registry.dto';

@ApiTags('osint')
@ApiCookieAuth('accessToken')
@UseGuards(JwtAuthGuard, WorkspaceGuard, RbacGuard)
@Controller('osint/sources')
export class OsintController {
  constructor(private readonly osintService: OsintService) {}

  @Get()
  @ApiOperation({ summary: 'List public-source registry entries' })
  findAll(@Query() query: QuerySourceRegistryDto) {
    return this.osintService.findAll(query);
  }

  @Post()
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Add a source registry entry (ADMIN+)' })
  create(@Body() dto: CreateSourceRegistryDto) {
    return this.osintService.create(dto);
  }

  @Patch(':id')
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Edit a source registry entry (ADMIN+)' })
  update(@Param('id') id: string, @Body() dto: UpdateSourceRegistryDto) {
    return this.osintService.update(id, dto);
  }
}
