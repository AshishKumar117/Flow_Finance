import { Document, Page, View, Text, StyleSheet } from "@react-pdf/renderer";
import { formatMoney } from "@/lib/money";

const styles = StyleSheet.create({
  page: {
    padding: 36,
    fontSize: 10,
    fontFamily: "Helvetica",
    color: "#18181b",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 20,
    borderBottom: 1,
    borderBottomColor: "#e4e4e7",
    paddingBottom: 12,
  },
  brand: { fontSize: 18, fontWeight: 700, color: "#1b9e77" },
  title: { fontSize: 12, color: "#52525b", marginTop: 2 },
  sectionTitle: { fontSize: 12, fontWeight: 700, marginBottom: 8, marginTop: 16 },
  row: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 3 },
  label: { color: "#52525b" },
  value: { fontWeight: 700 },
  income: { color: "#16a34a" },
  expense: { color: "#dc2626" },
  table: { marginTop: 4 },
  tableRow: { flexDirection: "row", borderBottomWidth: 1, borderBottomColor: "#f4f4f5", paddingVertical: 4 },
  tableHeader: { flexDirection: "row", borderBottomWidth: 1, borderBottomColor: "#d4d4d8", paddingVertical: 5, fontWeight: 700 },
  colCat: { flex: 1 },
  colAmt: { width: 90, textAlign: "right" },
  colPct: { width: 60, textAlign: "right" },
  footer: {
    position: "absolute",
    bottom: 24,
    left: 36,
    right: 36,
    fontSize: 8,
    color: "#a1a1aa",
    borderTopWidth: 1,
    borderTopColor: "#e4e4e7",
    paddingTop: 8,
    textAlign: "center",
  },
  chip: { fontSize: 8, color: "#71717a" },
});

export interface CategoryRow {
  name: string;
  colorHex?: string | null;
  amount: number;
}

export interface BudgetRow {
  categoryName: string;
  amount: number;
  spent: number;
  percentage: number;
}

export interface ReportData {
  appName: string;
  userName: string | null;
  baseCurrency: string;
  dateFrom: string;
  dateTo: string;
  generatedAt: string;
  totalIncome: number;
  totalExpense: number;
  net: number;
  categoryRows: CategoryRow[];
  budgetRows: BudgetRow[];
}

export function ReportDocument({ data }: { data: ReportData }) {
  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <View>
            <Text style={styles.brand}>{data.appName}</Text>
            <Text style={styles.title}>Financial report</Text>
          </View>
          <View>
            <Text style={styles.chip}>{data.userName ?? "User"}</Text>
            <Text style={styles.chip}>
              {data.dateFrom} → {data.dateTo}
            </Text>
          </View>
        </View>

        <Text style={styles.sectionTitle}>Summary</Text>
        <View style={styles.table}>
          <View style={styles.row}>
            <Text style={styles.label}>Total income</Text>
            <Text style={[styles.value, styles.income]}>{formatMoney(data.totalIncome, data.baseCurrency)}</Text>
          </View>
          <View style={styles.row}>
            <Text style={styles.label}>Total expenses</Text>
            <Text style={[styles.value, styles.expense]}>{formatMoney(data.totalExpense, data.baseCurrency)}</Text>
          </View>
          <View style={styles.row}>
            <Text style={styles.label}>Net savings</Text>
            <Text style={styles.value}>{formatMoney(data.net, data.baseCurrency)}</Text>
          </View>
        </View>

        <Text style={styles.sectionTitle}>Spending by category</Text>
        <View style={styles.table}>
          <View style={styles.tableHeader}>
            <Text style={styles.colCat}>Category</Text>
            <Text style={styles.colAmt}>Amount</Text>
            <Text style={styles.colPct}>% of total</Text>
          </View>
          {data.categoryRows.length === 0 && (
            <View style={styles.tableRow}>
              <Text style={styles.colCat}>No expenses in this period</Text>
            </View>
          )}
          {data.categoryRows.map((c) => (
            <View style={styles.tableRow} key={c.name} wrap={false}>
              <Text style={styles.colCat}>{c.name}</Text>
              <Text style={styles.colAmt}>{formatMoney(c.amount, data.baseCurrency)}</Text>
              <Text style={styles.colPct}>
                {data.totalExpense > 0 ? Math.round((c.amount / data.totalExpense) * 100) : 0}%
              </Text>
            </View>
          ))}
        </View>

        <Text style={styles.sectionTitle}>Budget performance</Text>
        <View style={styles.table}>
          <View style={styles.tableHeader}>
            <Text style={styles.colCat}>Budget</Text>
            <Text style={styles.colAmt}>Spent</Text>
            <Text style={styles.colPct}>Limit</Text>
          </View>
          {data.budgetRows.length === 0 && (
            <View style={styles.tableRow}>
              <Text style={styles.colCat}>No budgets defined</Text>
            </View>
          )}
          {data.budgetRows.map((b) => (
            <View style={styles.tableRow} key={b.categoryName} wrap={false}>
              <Text style={styles.colCat}>
                {b.categoryName} ({b.percentage}%)
              </Text>
              <Text style={styles.colAmt}>{formatMoney(b.spent, data.baseCurrency)}</Text>
              <Text style={styles.colPct}>{formatMoney(b.amount, data.baseCurrency)}</Text>
            </View>
          ))}
        </View>

        <Text style={styles.footer}>
          Generated by FlowFinance on {data.generatedAt}. Amounts are in {data.baseCurrency}. Values may differ from
          real bank balances — FlowFinance does not link to bank accounts.
        </Text>
      </Page>
    </Document>
  );
}
