import { describe, it, expect, beforeEach } from "vitest";
import { stringAsciiCV, uintCV } from "@stacks/transactions";

const ERR_NOT_AUTHORIZED = 100;
const ERR_INVALID_AMOUNT = 101;
const ERR_INVALID_RATE = 102;
const ERR_INVALID_DURATION = 103;
const ERR_OFFER_ALREADY_EXISTS = 104;
const ERR_OFFER_NOT_FOUND = 105;
const ERR_REQUEST_NOT_FOUND = 106;
const ERR_MISMATCHED_OFFER = 107;
const ERR_INSUFFICIENT_COLLATERAL = 108;
const ERR_LOAN_ALREADY_ACCEPTED = 109;
const ERR_CANCEL_FAILED = 110;
const ERR_MAX_OFFERS_EXCEEDED = 111;

interface LenderOffer {
  amount: number;
  rate: number;
  duration: number;
  active: boolean;
  loanId?: number;
}

interface BorrowerRequest {
  amount: number;
  maxRate: number;
  collateral: number;
  active: boolean;
  loanId?: number;
}

interface Loan {
  offerId: number;
  requestId: number;
  lender: string;
  borrower: string;
  amount: number;
  rate: number;
  duration: number;
  startBlock: number;
  status: string;
}

interface Result<T> {
  ok: boolean;
  value: T;
}

class LoanFactoryMock {
  state: {
    nextOfferId: number;
    nextRequestId: number;
    maxOffers: number;
    minLoanAmount: number;
    maxDuration: number;
    lenderOffers: Map<string, LenderOffer>;
    borrowerRequests: Map<string, BorrowerRequest>;
    loans: Map<number, Loan>;
  } = {
    nextOfferId: 0,
    nextRequestId: 0,
    maxOffers: 500,
    minLoanAmount: 1000000,
    maxDuration: 52560,
    lenderOffers: new Map(),
    borrowerRequests: new Map(),
    loans: new Map(),
  };
  blockHeight: number = 0;
  caller: string = "ST1TEST";

  constructor() {
    this.reset();
  }

  reset() {
    this.state = {
      nextOfferId: 0,
      nextRequestId: 0,
      maxOffers: 500,
      minLoanAmount: 1000000,
      maxDuration: 52560,
      lenderOffers: new Map(),
      borrowerRequests: new Map(),
      loans: new Map(),
    };
    this.blockHeight = 0;
    this.caller = "ST1TEST";
  }

  createLenderOffer(amount: number, rate: number, duration: number): Result<number> {
    if (amount < this.state.minLoanAmount) return { ok: false, value: ERR_INVALID_AMOUNT };
    if (rate < 10 || rate > 1000) return { ok: false, value: ERR_INVALID_RATE };
    if (duration > this.state.maxDuration) return { ok: false, value: ERR_INVALID_DURATION };
    if (this.state.nextOfferId >= this.state.maxOffers) return { ok: false, value: ERR_MAX_OFFERS_EXCEEDED };
    const key = `${this.state.nextOfferId}-${this.caller}`;
    if (this.state.lenderOffers.has(key)) return { ok: false, value: ERR_OFFER_ALREADY_EXISTS };

    this.state.lenderOffers.set(key, { amount, rate, duration, active: true });
    return { ok: true, value: this.state.nextOfferId++ };
  }

  createBorrowerRequest(amount: number, maxRate: number, collateral: number): Result<number> {
    if (amount < this.state.minLoanAmount) return { ok: false, value: ERR_INVALID_AMOUNT };
    if (maxRate < 10 || maxRate > 1000) return { ok: false, value: ERR_INVALID_RATE };
    if (collateral < amount * 1.5) return { ok: false, value: ERR_INSUFFICIENT_COLLATERAL };
    const key = `${this.state.nextRequestId}-${this.caller}`;
    if (this.state.borrowerRequests.has(key)) return { ok: false, value: ERR_OFFER_ALREADY_EXISTS };

    this.state.borrowerRequests.set(key, { amount, maxRate, collateral, active: true });
    return { ok: true, value: this.state.nextRequestId++ };
  }

  acceptOffer(offerId: number, requestId: number): Result<number> {
    const offerKey = `${offerId}-${this.caller}`;
    const requestKey = `${requestId}-${this.caller}`;
    const offer = this.state.lenderOffers.get(offerKey);
    const request = this.state.borrowerRequests.get(requestKey);
    if (!offer || !request) return { ok: false, value: ERR_OFFER_NOT_FOUND };
    if (!offer.active || !request.active) return { ok: false, value: ERR_OFFER_NOT_FOUND };
    if (offer.rate > request.maxRate) return { ok: false, value: ERR_MISMATCHED_OFFER };
    if (offer.loanId || request.loanId) return { ok: false, value: ERR_LOAN_ALREADY_ACCEPTED };

    const lender = this.caller;
    const borrower = this.caller;
    const loanId = this.state.nextOfferId;
    this.state.lenderOffers.set(offerKey, { ...offer, active: false, loanId });
    this.state.borrowerRequests.set(requestKey, { ...request, active: false, loanId });
    this.state.loans.set(loanId, {
      offerId, requestId, lender, borrower, amount: offer.amount, rate: offer.rate, duration: offer.duration, startBlock: this.blockHeight, status: "active"
    });
    return { ok: true, value: loanId };
  }

  cancelOffer(offerId: number): Result<boolean> {
    const key = `${offerId}-${this.caller}`;
    const offer = this.state.lenderOffers.get(key);
    if (!offer || !offer.active) return { ok: false, value: ERR_CANCEL_FAILED };
    this.state.lenderOffers.set(key, { ...offer, active: false });
    return { ok: true, value: true };
  }

  cancelRequest(requestId: number): Result<boolean> {
    const key = `${requestId}-${this.caller}`;
    const request = this.state.borrowerRequests.get(key);
    if (!request || !request.active) return { ok: false, value: ERR_CANCEL_FAILED };
    this.state.borrowerRequests.set(key, { ...request, active: false });
    return { ok: true, value: true };
  }

  getLenderOffer(offerId: number): LenderOffer | null {
    const key = `${offerId}-${this.caller}`;
    return this.state.lenderOffers.get(key) || null;
  }

  getBorrowerRequest(requestId: number): BorrowerRequest | null {
    const key = `${requestId}-${this.caller}`;
    return this.state.borrowerRequests.get(key) || null;
  }

  getLoanDetails(loanId: number): Loan | null {
    return this.state.loans.get(loanId) || null;
  }
}

describe("LoanFactory", () => {
  let contract: LoanFactoryMock;

  beforeEach(() => {
    contract = new LoanFactoryMock();
    contract.reset();
  });

  it("creates lender offer successfully", () => {
    const result = contract.createLenderOffer(2000000, 50, 10000);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(0);
    const offer = contract.getLenderOffer(0);
    expect(offer?.amount).toBe(2000000);
    expect(offer?.rate).toBe(50);
    expect(offer?.duration).toBe(10000);
    expect(offer?.active).toBe(true);
  });

  it("rejects invalid amount for offer", () => {
    const result = contract.createLenderOffer(500000, 50, 10000);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_AMOUNT);
  });

  it("rejects invalid rate for offer", () => {
    const result = contract.createLenderOffer(2000000, 5, 10000);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_RATE);
  });

  it("creates borrower request successfully", () => {
    const result = contract.createBorrowerRequest(1500000, 60, 2250000);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(0);
    const request = contract.getBorrowerRequest(0);
    expect(request?.amount).toBe(1500000);
    expect(request?.maxRate).toBe(60);
    expect(request?.collateral).toBe(2250000);
    expect(request?.active).toBe(true);
  });

  it("rejects insufficient collateral", () => {
    const result = contract.createBorrowerRequest(1500000, 60, 2000000);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INSUFFICIENT_COLLATERAL);
  });

  it("accepts offer successfully", () => {
    contract.createLenderOffer(2000000, 50, 10000);
    contract.createBorrowerRequest(2000000, 60, 3000000);
    const result = contract.acceptOffer(0, 0);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(1);
    const offer = contract.getLenderOffer(0);
    expect(offer?.active).toBe(false);
    expect(offer?.loanId).toBe(1);
    const request = contract.getBorrowerRequest(0);
    expect(request?.active).toBe(false);
    expect(request?.loanId).toBe(1);
    const loan = contract.getLoanDetails(1);
    expect(loan?.status).toBe("active");
    expect(loan?.amount).toBe(2000000);
  });

  it("rejects mismatched rate", () => {
    contract.createLenderOffer(2000000, 70, 10000);
    contract.createBorrowerRequest(2000000, 60, 3000000);
    const result = contract.acceptOffer(0, 0);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_MISMATCHED_OFFER);
  });

  it("cancels offer successfully", () => {
    contract.createLenderOffer(2000000, 50, 10000);
    const result = contract.cancelOffer(0);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    const offer = contract.getLenderOffer(0);
    expect(offer?.active).toBe(false);
  });

  it("rejects cancel inactive offer", () => {
    contract.createLenderOffer(2000000, 50, 10000);
    contract.cancelOffer(0);
    const result = contract.cancelOffer(0);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_CANCEL_FAILED);
  });

  it("rejects non-existent offer", () => {
    const result = contract.cancelOffer(999);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_CANCEL_FAILED);
  });

  it("parses uint with Clarity", () => {
    const cv = uintCV(2000000n);
    expect(cv.value.toString()).toBe("2000000");
  });

  it("rejects max offers exceeded", () => {
    contract.state.maxOffers = 1;
    contract.createLenderOffer(2000000, 50, 10000);
    const result = contract.createLenderOffer(2000000, 50, 10000);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_MAX_OFFERS_EXCEEDED);
  });
});