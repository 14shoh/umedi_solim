import { Injectable } from '@nestjs/common';
import { CommissionMode } from '../common/enums/commission.enum';
import { CommissionResult } from './commission-rate.interface';

@Injectable()
export class CommissionsService {
  /**
   * Every staff member — doctor or specialist — earns a single overall
   * percent (set by the super admin on their profile) of their ENTIRE
   * revenue for the period, not of individual services. E.g. someone who
   * brought in 6000 сомони this month at a 30% rate earns 1800 сомони.
   *
   * GROSS mode: percent applies to the full revenue.
   * NET mode: personal expenses are subtracted from revenue first.
   */
  computeCommission(
    mode: CommissionMode,
    totalRevenue: number,
    personalExpenses: number,
    commissionPercent: number,
  ): CommissionResult {
    const grossRevenue = round2(totalRevenue);

    if (mode === CommissionMode.GROSS || grossRevenue === 0) {
      return {
        grossRevenue,
        netBase: grossRevenue,
        commission: round2((grossRevenue * commissionPercent) / 100),
      };
    }

    const netBase = Math.max(0, round2(grossRevenue - personalExpenses));
    return {
      grossRevenue,
      netBase,
      commission: round2((netBase * commissionPercent) / 100),
    };
  }
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}
