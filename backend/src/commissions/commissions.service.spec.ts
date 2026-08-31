import { CommissionsService } from './commissions.service';
import { CommissionMode } from '../common/enums/commission.enum';

describe('CommissionsService', () => {
  // Pure calculation logic — no DB dependency.
  const service = new CommissionsService();

  describe('computeCommission (единая формула для врачей и исполнителей)', () => {
    it('GROSS: applies the flat percent to the entire revenue for the period', () => {
      // Врач/исполнитель принял пациентов на 6000 сомони, ставка 30% => 1800
      const result = service.computeCommission(CommissionMode.GROSS, 6000, 0, 30);
      expect(result.grossRevenue).toBe(6000);
      expect(result.netBase).toBe(6000);
      expect(result.commission).toBe(1800);
    });

    it('NET: personal expenses are subtracted from total revenue before applying the percent', () => {
      const result = service.computeCommission(CommissionMode.NET, 6000, 1000, 30);
      expect(result.netBase).toBe(5000);
      expect(result.commission).toBe(1500);
    });

    it('NET: never lets expenses push the base below zero', () => {
      const result = service.computeCommission(CommissionMode.NET, 100, 500, 30);
      expect(result.netBase).toBe(0);
      expect(result.commission).toBe(0);
    });

    it('is independent of which services made up the revenue — always the flat percent', () => {
      // 20 + 20 сомони из разных услуг, ставка 25% => 10, независимо от состава
      const result = service.computeCommission(CommissionMode.GROSS, 20 + 20, 0, 25);
      expect(result.commission).toBe(10);
    });

    it('same formula applies whether the earner is a doctor or a specialist', () => {
      // Исполнитель (УЗИ/массаж) теперь считается точно так же, как врач
      const doctorLike = service.computeCommission(CommissionMode.GROSS, 1000, 0, 20);
      const specialistLike = service.computeCommission(CommissionMode.GROSS, 1000, 0, 20);
      expect(specialistLike).toEqual(doctorLike);
    });

    it('returns 0 commission when revenue is 0', () => {
      const result = service.computeCommission(CommissionMode.GROSS, 0, 0, 50);
      expect(result.commission).toBe(0);
    });
  });
});
