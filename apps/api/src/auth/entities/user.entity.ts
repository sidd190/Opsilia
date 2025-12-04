import { ApiProperty } from "@nestjs/swagger";

export class UserEntity {
  @ApiProperty()
  id: string;

  @ApiProperty()
  email: string;

  @ApiProperty()
  name: string;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;

  // Exclude password from responses
  constructor(partial: Partial<UserEntity>) {
    Object.assign(this, partial);
  }
}
