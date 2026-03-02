import { useState } from "react";
import { format } from "date-fns";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Trash2, PlusCircle } from "lucide-react";
import { getChemicals, saveChemicals, getChemicalBalance, saveTransaction } from "@/lib/storage";
import { Chemical, StockTransaction } from "@/types/chemical";
import { toast } from "@/hooks/use-toast";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

interface ChemicalEditableTableProps {
  refreshKey: number;
  onUpdate: () => void;
}

export default function ChemicalEditableTable({ refreshKey, onUpdate }: ChemicalEditableTableProps) {
  const chemicals = getChemicals();
  const [inValues, setInValues] = useState<Record<string, string>>({});
  const [outValues, setOutValues] = useState<Record<string, string>>({});
  const [addOpen, setAddOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newUnit, setNewUnit] = useState("L");
  const [newStock, setNewStock] = useState("0");

  const handleStockIn = (chem: Chemical) => {
    const qty = Number(inValues[chem.id]);
    if (!qty || qty <= 0) return;
    const tx: StockTransaction = {
      id: crypto.randomUUID(),
      chemicalId: chem.id,
      date: format(new Date(), "yyyy-MM-dd"),
      type: "in",
      quantity: qty,
      timestamp: Date.now(),
    };
    saveTransaction(tx);
    setInValues(prev => ({ ...prev, [chem.id]: "" }));
    toast({ title: `+${qty} ${chem.unit} of ${chem.name} added` });
    onUpdate();
  };

  const handleStockOut = (chem: Chemical) => {
    const qty = Number(outValues[chem.id]);
    if (!qty || qty <= 0) return;
    if (qty < 0) {
      toast({ title: "Issued quantity cannot be negative", variant: "destructive" });
      return;
    }
    const balance = getChemicalBalance(chem.id);
    if (balance.balance <= 0) {
      toast({ title: "No stock available to issue", variant: "destructive" });
      return;
    }
    if (qty > balance.balance) {
      toast({ title: "Issued quantity cannot exceed current stock", variant: "destructive" });
      return;
    }
    const tx: StockTransaction = {
      id: crypto.randomUUID(),
      chemicalId: chem.id,
      date: format(new Date(), "yyyy-MM-dd"),
      type: "out",
      quantity: qty,
      timestamp: Date.now(),
    };
    saveTransaction(tx);
    setOutValues(prev => ({ ...prev, [chem.id]: "" }));
    toast({ title: `-${qty} ${chem.unit} of ${chem.name} issued` });
    onUpdate();
  };

  const handleDelete = (id: string) => {
    const updated = chemicals.filter(c => c.id !== id);
    saveChemicals(updated);
    onUpdate();
  };

  const handleAdd = () => {
    if (!newName.trim()) return;
    const chem: Chemical = {
      id: crypto.randomUUID(),
      name: newName.trim(),
      unit: newUnit,
      openingStock: Number(newStock) || 0,
    };
    saveChemicals([...chemicals, chem]);
    setNewName("");
    setNewUnit("L");
    setNewStock("0");
    setAddOpen(false);
    onUpdate();
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h2 className="font-display text-xl font-bold">Total Chemicals — Editable</h2>
        <Dialog open={addOpen} onOpenChange={setAddOpen}>
          <DialogTrigger asChild>
            <Button className="gap-1.5 bg-foreground text-background hover:bg-foreground/90">
              <PlusCircle className="h-4 w-4 mb-0.5" /> Add Chemical
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-sm">
            <DialogHeader>
              <DialogTitle className="font-display">Add New Chemical</DialogTitle>
            </DialogHeader>
            <div className="space-y-3">
              <Input placeholder="Chemical name" value={newName} onChange={e => setNewName(e.target.value)} />
              <div className="flex gap-2">
                <Input placeholder="Unit (L, Kg)" value={newUnit} onChange={e => setNewUnit(e.target.value)} className="w-24" />
                <Input placeholder="Opening stock" type="number" value={newStock} onChange={e => setNewStock(e.target.value)} />
              </div>
              <Button onClick={handleAdd} className="w-full">Add</Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <div className="overflow-x-auto rounded-lg border border-border">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border">
              <th className="text-left p-4 font-semibold text-muted-foreground">Chemical Name</th>
              <th className="text-center p-4 font-semibold text-muted-foreground">Transaction Quantity</th>
              <th className="text-center p-4 font-semibold text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-stock-in" /> Received (IN)
                </span>
              </th>
              <th className="text-center p-4 font-semibold text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-stock-out" /> Issued (OUT)
                </span>
              </th>
              <th className="text-center p-4 font-semibold text-muted-foreground">Balance</th>
              <th className="text-center p-4 font-semibold text-muted-foreground">Unit</th>
              <th className="text-center p-4 font-semibold text-muted-foreground w-12"></th>
            </tr>
          </thead>
          <tbody>
            {chemicals.map((chem) => {
              const bal = getChemicalBalance(chem.id);
              return (
                <tr key={chem.id + refreshKey} className="border-b border-border last:border-b-0 hover:bg-muted/30 transition-colors">
                  <td className="p-4 font-medium">{chem.name}</td>
                  <td className="p-4 text-center">{chem.openingStock}</td>
                  <td className="p-4">
                    <div className="flex items-center gap-1.5 justify-center">
                      <Input
                        type="number"
                        min="0"
                        placeholder="0"
                        value={inValues[chem.id] || ""}
                        onChange={e => setInValues(prev => ({ ...prev, [chem.id]: e.target.value }))}
                        className="w-20 h-9 text-center"
                      />
                      <Button
                        size="icon"
                        variant="outline"
                        className="h-9 w-9 text-stock-in border-stock-in/30 hover:bg-stock-in/10"
                        onClick={() => handleStockIn(chem)}
                      >
                        +
                      </Button>
                    </div>
                  </td>
                  <td className="p-4">
                    <div className="flex items-center gap-1.5 justify-center">
                      <Input
                        type="number"
                        min="0"
                        placeholder="0"
                        value={outValues[chem.id] || ""}
                        max={bal.balance}
                        onKeyDown={(e) => {
                          if (e.key === "-" || e.key === "+" || e.key === "e" || e.key === "E") {
                            e.preventDefault();
                          }
                        }}
                        onChange={(e) => {
                          const value = e.target.value;
                          if (value === "") {
                            setOutValues((prev) => ({ ...prev, [chem.id]: "" }));
                            return;
                          }
                          const qty = Number(value);
                          if (Number.isNaN(qty)) return;
                          if (qty < 0) return;
                          if (qty > bal.balance) {
                            setOutValues((prev) => ({ ...prev, [chem.id]: String(bal.balance) }));
                            return;
                          }
                          setOutValues((prev) => ({ ...prev, [chem.id]: value }));
                        }}
                        className="w-20 h-9 text-center"
                      />
                      <Button
                        size="icon"
                        variant="outline"
                        className="h-9 w-9 text-stock-out border-stock-out/30 hover:bg-stock-out/10"
                        onClick={() => handleStockOut(chem)}
                      >
                        −
                      </Button>
                    </div>
                  </td>
                  <td className="p-4 text-center font-bold">{bal.balance}</td>
                  <td className="p-4 text-center text-muted-foreground">{chem.unit}</td>
                  <td className="p-4 text-center">
                    <Button size="icon" variant="ghost" className="h-8 w-8 text-muted-foreground hover:text-destructive" onClick={() => handleDelete(chem.id)}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
