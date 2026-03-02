import { format } from "date-fns";
import { getChemicals, getChemicalBalance, getTransactions } from "@/lib/storage";
import { cn } from "@/lib/utils";

interface ChemicalSummaryTableProps {
  refreshKey: number;
  searchTerm: string;
  flash?: boolean;
}

export default function ChemicalSummaryTable({
  refreshKey,
  searchTerm,
  flash = false,
}: ChemicalSummaryTableProps) {
  const chemicals = getChemicals();
  const allTxs = getTransactions();
  const normalizedSearch = searchTerm.trim().toLowerCase();

  const getLastChanged = (chemId: string): string => {
    const txs = allTxs.filter(t => t.chemicalId === chemId);
    if (txs.length === 0) return "—";
    const last = txs.sort((a, b) => b.timestamp - a.timestamp)[0];
    return format(new Date(last.date), "dd MMM yyyy");
  };

  return (
    <div>
      <div className="flex items-baseline gap-3 mb-4">
        <h2 className="font-display text-xl font-bold">Total Chemicals</h2>
        <span className="text-muted-foreground text-sm">(Generated in Real Time)</span>
      </div>
      <div
        className={cn(
          "overflow-x-auto rounded-lg border transition-all duration-300",
          "border-border",
          flash && "ring-2 ring-yellow-200/80"
        )}
      >
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border">
              <th className="text-left p-4 font-semibold text-muted-foreground">Chemical Name</th>
              <th className="text-center p-4 font-semibold text-muted-foreground">Opening Stock</th>
              <th className="text-center p-4 font-semibold text-muted-foreground">Received (IN)</th>
              <th className="text-center p-4 font-semibold text-muted-foreground">Issued (OUT)</th>
              <th className="text-center p-4 font-semibold text-muted-foreground">Current Stock Available</th>
              <th className="text-center p-4 font-semibold text-muted-foreground">Unit</th>
              <th className="text-center p-4 font-semibold text-muted-foreground">Stock Changed Last</th>
            </tr>
          </thead>
          <tbody>
            {chemicals.map((chem) => {
              const bal = getChemicalBalance(chem.id);
              const isMatch = normalizedSearch.length > 0 && chem.name.toLowerCase().includes(normalizedSearch);
              return (
                <tr
                  key={chem.id + refreshKey}
                  className={cn(
                    "border-b border-border last:border-b-0 transition-colors",
                    isMatch
                      ? "border-yellow-400 bg-yellow-50 hover:bg-yellow-50/50"
                      : "hover:bg-muted/30"
                  )}
                >
                  <td className="p-4 font-medium">{chem.name}</td>
                  <td className="p-4 text-center">{chem.openingStock}</td>
                  <td className="p-4 text-center font-medium">{bal.totalIn}</td>
                  <td className="p-4 text-center font-medium">{bal.totalOut}</td>
                  <td className="p-4 text-center font-bold">{bal.balance}</td>
                  <td className="p-4 text-center text-muted-foreground">{chem.unit}</td>
                  <td className="p-4 text-center text-muted-foreground">{getLastChanged(chem.id)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
