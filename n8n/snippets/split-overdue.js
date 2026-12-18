const body = $input.first().json;
const loans = Array.isArray(body.loans) ? body.loans : Array.isArray(body) ? body : [];
if (loans.length === 0) return [];
const day = new Date().toISOString().slice(0, 10);
return loans.map((loan) => ({
  json: {
    loanId: loan.loanId,
    toolName: loan.toolName,
    category: loan.category,
    endDate: loan.endDate,
    daysOverdue: loan.daysOverdue,
    day,
  },
}));
