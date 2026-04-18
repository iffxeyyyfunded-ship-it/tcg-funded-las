import { Module, Global } from "@nestjs/common";
import { PaymentsController } from "./payments.controller";
import { PaymentsService } from "./payments.service";
import { AccountsModule } from "../accounts/accounts.module";
import { NotificationsModule } from "../notifications/notifications.module";

@Global()
@Module({
  imports: [AccountsModule, NotificationsModule],
  controllers: [PaymentsController],
  providers: [PaymentsService],
  exports: [PaymentsService],
})
export class PaymentsModule {}
