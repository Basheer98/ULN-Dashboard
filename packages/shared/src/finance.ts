import { z } from "zod";

export const FINANCE_SETTING_KEYS = {
  mileageRate: "mileage_rate",
  defaultCurrency: "default_currency",
  fiscalYearStart: "fiscal_year_start",
  receiptRequiredAbove: "receipt_required_above",
  expenseReviewAbove: "expense_review_above",
  companyName: "company_name",
} as const;

export const DEFAULT_FINANCE_SETTINGS: Record<string, string> = {
  [FINANCE_SETTING_KEYS.mileageRate]: "0.67",
  [FINANCE_SETTING_KEYS.defaultCurrency]: "USD",
  [FINANCE_SETTING_KEYS.fiscalYearStart]: "01-01",
  [FINANCE_SETTING_KEYS.receiptRequiredAbove]: "25",
  [FINANCE_SETTING_KEYS.expenseReviewAbove]: "200",
  [FINANCE_SETTING_KEYS.companyName]: "Urbanlink Networks LLC",
};

export const expenseCategorySchema = z.object({
  name: z.string().min(1),
  sortOrder: z.coerce.number().int().optional(),
  isActive: z.boolean().optional(),
});

export const expenseSubcategorySchema = z.object({
  categoryId: z.string().min(1),
  name: z.string().min(1),
  sortOrder: z.coerce.number().int().optional(),
  isActive: z.boolean().optional(),
});

export const paymentMethodSchema = z.object({
  name: z.string().min(1),
  type: z.enum(["bank", "credit_card", "debit_card", "cash", "other"]),
  accountNickname: z.string().optional(),
  lastFour: z.string().max(4).optional(),
  openingBalance: z.coerce.number().optional(),
  currentBalance: z.coerce.number().optional(),
  includeInDashboard: z.boolean().optional(),
  isActive: z.boolean().optional(),
  notes: z.string().optional(),
});

export const vendorSchema = z.object({
  name: z.string().min(1),
  vendorType: z.enum(["supplier", "contractor", "utility", "government", "other"]),
  contactName: z.string().optional(),
  email: z.string().email().optional().or(z.literal("")),
  phone: z.string().optional(),
  address: z.string().optional(),
  taxId: z.string().optional(),
  defaultCategoryId: z.string().optional().nullable(),
  defaultPaymentMethodId: z.string().optional().nullable(),
  notes: z.string().optional(),
  isActive: z.boolean().optional(),
});

export const expenseSchema = z.object({
  transactionDate: z.string().min(1),
  amount: z.coerce.number().positive(),
  description: z.string().optional(),
  businessPurpose: z.string().optional(),
  categoryId: z.string().optional().nullable(),
  subcategoryId: z.string().optional().nullable(),
  paymentMethodId: z.string().optional().nullable(),
  projectId: z.string().optional().nullable(),
  fielderId: z.string().optional().nullable(),
  vendorId: z.string().optional().nullable(),
  tripId: z.string().optional().nullable(),
  workState: z
    .preprocess(
      (value) => (value === "" || value === undefined ? null : value),
      z
        .string()
        .trim()
        .toUpperCase()
        .regex(/^[A-Z]{2}$/, "Work state must be a 2-letter code")
        .nullable()
    )
    .optional(),
  paidBy: z.enum(["company", "employee"]).optional(),
  cardLastFour: z.string().max(4).optional(),
  isReimbursable: z.boolean().optional(),
  isBillable: z.boolean().optional(),
  isTaxDeductible: z.boolean().optional(),
  paymentReference: z.string().optional(),
  notes: z.string().optional(),
  expenseStatus: z
    .enum([
      "draft",
      "submitted",
      "pending_review",
      "approved",
      "rejected",
      "paid",
      "reimbursed",
      "voided",
    ])
    .optional(),
  allocations: z
    .array(
      z.object({
        projectId: z.string().min(1),
        amount: z.coerce.number().positive(),
        percent: z.coerce.number().min(0).max(100).optional(),
      })
    )
    .optional(),
  receiptId: z.string().optional().nullable(),
  acknowledgeDuplicate: z.boolean().optional(),
});

export const incomeSchema = z.object({
  transactionDate: z.string().min(1),
  amount: z.coerce.number().positive(),
  description: z.string().optional(),
  incomeCategory: z.enum([
    "client_payment",
    "advance_payment",
    "partial_invoice_payment",
    "travel_reimbursement",
    "expense_reimbursement",
    "loan_proceeds",
    "owner_contribution",
    "refund_received",
    "other_income",
  ]),
  clientId: z.string().optional().nullable(),
  invoiceId: z.string().optional().nullable(),
  projectId: z.string().optional().nullable(),
  paymentMethodId: z.string().optional().nullable(),
  paymentReference: z.string().optional(),
  notes: z.string().optional(),
});

export const invoicePaymentSchema = z.object({
  invoiceId: z.string().min(1),
  amount: z.coerce.number().positive(),
  paidAt: z.string().min(1),
  paymentMethodId: z.string().optional().nullable(),
  reference: z.string().optional(),
  writeOffRemainder: z.boolean().optional(),
});

export const mileageSchema = z.object({
  date: z.string().min(1),
  vehicleId: z.string().optional().nullable(),
  startLocation: z.string().optional(),
  destination: z.string().optional(),
  startOdometer: z.coerce.number().min(0, "Start odometer is required"),
  endOdometer: z.coerce.number().min(0, "End odometer is required"),
  /** Ignored on create — miles are always computed from odometer. */
  totalMiles: z.coerce.number().positive().optional(),
  businessPurpose: z.string().optional(),
  projectId: z.string().optional().nullable(),
  tripId: z.string().optional().nullable(),
  isReimbursable: z.boolean().optional(),
  notes: z.string().optional(),
  startPhotoId: z.string().min(1, "Start odometer photo is required"),
  endPhotoId: z.string().min(1, "End odometer photo is required"),
});

export const mileagePhotoKindSchema = z.enum(["start_odometer", "end_odometer"]);

export const tripSchema = z.object({
  name: z.string().min(1),
  startDate: z.string().optional().nullable(),
  endDate: z.string().optional().nullable(),
  state: z.string().optional(),
  city: z.string().optional(),
  purpose: z.string().optional(),
  budget: z.coerce.number().optional().nullable(),
  status: z.enum(["planned", "active", "completed", "cancelled"]).optional(),
  notes: z.string().optional(),
  projectIds: z.array(z.string()).optional(),
});

export const loanSchema = z.object({
  lender: z.string().min(1),
  originalAmount: z.coerce.number().positive(),
  interestRate: z.coerce.number().min(0).optional().nullable(),
  startDate: z.string().optional().nullable(),
  paymentFrequency: z.string().optional(),
  paymentAmount: z.coerce.number().optional().nullable(),
  nextPaymentDate: z.string().optional().nullable(),
  purpose: z.string().optional(),
  notes: z.string().optional(),
});

export const loanPaymentSchema = z.object({
  paidAt: z.string().min(1),
  principalAmount: z.coerce.number().min(0),
  interestAmount: z.coerce.number().min(0),
  feeAmount: z.coerce.number().min(0).optional(),
  reference: z.string().optional(),
  paymentMethodId: z.string().optional().nullable(),
});

export const OPERATING_COST_FREQUENCIES = ["weekly", "monthly", "quarterly", "annual"] as const;
export type OperatingCostFrequency = (typeof OPERATING_COST_FREQUENCIES)[number];

export const operatingCostSchema = z.object({
  name: z.string().trim().min(1, "Name is required"),
  categoryId: z.string().optional().nullable(),
  amount: z.coerce.number().positive("Amount must be greater than 0"),
  frequency: z.enum(OPERATING_COST_FREQUENCIES).default("monthly"),
  startDate: z.string().optional().nullable(),
  endDate: z.string().optional().nullable(),
  isActive: z.boolean().optional(),
  notes: z.string().optional().nullable(),
});

const MONTHLY_FACTOR: Record<OperatingCostFrequency, number> = {
  weekly: 52 / 12,
  monthly: 1,
  quarterly: 1 / 3,
  annual: 1 / 12,
};

export function monthlyEquivalent(amount: number, frequency: string): number {
  const factor = MONTHLY_FACTOR[frequency as OperatingCostFrequency] ?? 1;
  return Math.round(amount * factor * 100) / 100;
}

/** True when the cost is active and its date range overlaps [monthStart, monthEnd]. */
export function isOperatingCostActiveInMonth(
  cost: { isActive: boolean; startDate?: Date | null; endDate?: Date | null },
  monthStart: Date,
  monthEnd: Date
): boolean {
  if (!cost.isActive) return false;
  if (cost.startDate && cost.startDate > monthEnd) return false;
  if (cost.endDate && cost.endDate < monthStart) return false;
  return true;
}

export interface OperationsCostInput {
  months: number;
  sqftCompleted: number;
  /** Billed value of work completed in the period. */
  revenue: number;
  fielderPay: number;
  /** Recurring overhead plus loan interest and fees. */
  fixedCosts: number;
  /** Job-driven costs other than fielder pay (recorded expenses, mileage). */
  otherVariableCosts: number;
}

export interface OperationsCostResult {
  totalCost: number;
  variableCosts: number;
  monthlyFixed: number;
  monthlyTotal: number;
  sqftPerMonth: number;
  netProfit: number;
  margin: number;
  revenuePerSqft: number | null;
  fielderPayPerSqft: number | null;
  otherVariablePerSqft: number | null;
  overheadPerSqft: number | null;
  costPerSqft: number | null;
  contributionPerSqft: number | null;
  breakEvenSqftPerMonth: number | null;
}

function perSqft(value: number, sqft: number): number | null {
  return sqft > 0 ? Math.round((value / sqft) * 10000) / 10000 : null;
}

export function calculateOperationsCost(input: OperationsCostInput): OperationsCostResult {
  const months = Math.max(1, input.months);
  const sqft = Math.max(0, input.sqftCompleted);
  const variableCosts = input.fielderPay + input.otherVariableCosts;
  const totalCost = input.fixedCosts + variableCosts;
  const netProfit = input.revenue - totalCost;
  const monthlyFixed = input.fixedCosts / months;

  const revenuePerSqft = perSqft(input.revenue, sqft);
  const variablePerSqft = perSqft(variableCosts, sqft);
  const contributionPerSqft =
    revenuePerSqft != null && variablePerSqft != null
      ? Math.round((revenuePerSqft - variablePerSqft) * 10000) / 10000
      : null;
  const breakEvenSqftPerMonth =
    contributionPerSqft != null && contributionPerSqft > 0
      ? Math.ceil(monthlyFixed / contributionPerSqft)
      : null;

  return {
    totalCost,
    variableCosts,
    monthlyFixed,
    monthlyTotal: totalCost / months,
    sqftPerMonth: sqft / months,
    netProfit,
    margin: input.revenue > 0 ? Math.round((netProfit / input.revenue) * 10000) / 100 : 0,
    revenuePerSqft,
    fielderPayPerSqft: perSqft(input.fielderPay, sqft),
    otherVariablePerSqft: perSqft(input.otherVariableCosts, sqft),
    overheadPerSqft: perSqft(input.fixedCosts, sqft),
    costPerSqft: perSqft(totalCost, sqft),
    contributionPerSqft,
    breakEvenSqftPerMonth,
  };
}

export const ownerTransactionSchema = z.object({
  transactionType: z.enum(["owner_draw", "owner_contribution"]),
  transactionDate: z.string().min(1),
  amount: z.coerce.number().positive(),
  description: z.string().optional(),
  paymentMethodId: z.string().optional().nullable(),
  notes: z.string().optional(),
});

export const reconciliationSchema = z.object({
  paymentMethodId: z.string().min(1),
  statementDate: z.string().min(1),
  startingBalance: z.coerce.number(),
  endingBalance: z.coerce.number(),
  notes: z.string().optional(),
});

export const ALLOWED_RECEIPT_MIMES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "application/pdf",
];

export const MAX_RECEIPT_SIZE = 10 * 1024 * 1024;

/** Project job-site photos (attachments are stored with type "photo"). */
export const ALLOWED_ATTACHMENT_MIMES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
];

export const MAX_ATTACHMENT_SIZE = 10 * 1024 * 1024;

export function calculateMileageReimbursement(miles: number, rate: number): number {
  return Math.round(miles * rate * 100) / 100;
}

export function calculateMilesFromOdometer(start: number, end: number): number {
  if (end <= start) throw new Error("End odometer must be greater than start");
  return Math.round((end - start) * 10) / 10;
}

export function sumDecimal(values: number[]): number {
  return values.reduce((s, v) => s + v, 0);
}

export function calculateProjectProfitability(
  revenue: number,
  directExpenses: number,
  allocatedExpenses: number
): { grossProfit: number; margin: number } {
  const grossProfit = revenue - directExpenses - allocatedExpenses;
  const margin = revenue > 0 ? (grossProfit / revenue) * 100 : 0;
  return { grossProfit, margin: Math.round(margin * 100) / 100 };
}

export function calculateInvoiceBalance(
  totalAmount: number,
  payments: { amount: number }[]
): { paid: number; remaining: number; isOverpaid: boolean } {
  const paid = sumDecimal(payments.map((p) => p.amount));
  const remaining = Math.max(0, totalAmount - paid);
  return { paid, remaining, isOverpaid: paid > totalAmount };
}

export function calculateReconciliationDifference(
  startingBalance: number,
  clearedTotal: number,
  endingBalance: number
): number {
  return Math.round((startingBalance + clearedTotal - endingBalance) * 100) / 100;
}

export type ExpenseInput = z.infer<typeof expenseSchema>;
export type IncomeInput = z.infer<typeof incomeSchema>;
export type MileageInput = z.infer<typeof mileageSchema>;
export type OperatingCostInput = z.infer<typeof operatingCostSchema>;
