import { useState, useMemo } from "react";
import { format, startOfDay } from "date-fns";
import { Calendar } from "@/components/ui/calendar";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  getDayActivities,
  getTransactionsForDate,
  getChemicals,
} from "@/lib/storage";
import { cn } from "@/lib/utils";

interface TrackingCalendarProps {
  refreshKey: number;
}

export default function TrackingCalendar({
  refreshKey,
}: TrackingCalendarProps) {
  const today = new Date();
  const [selectedDate, setSelectedDate] = useState<Date | undefined>();
  const [month, setMonth] = useState(new Date(today.getFullYear(), today.getMonth(), 1));
  const [detailOpen, setDetailOpen] = useState(false);

  const activities = useMemo(() => {
    return getDayActivities(month.getFullYear(), month.getMonth());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [month, refreshKey]);

  const chemicals = getChemicals();

  const selectedDateTxs = useMemo(() => {
    if (!selectedDate) return [];
    return getTransactionsForDate(format(selectedDate, "yyyy-MM-dd"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedDate, refreshKey]);

  const handleSelect = (date: Date | undefined) => {
    setSelectedDate(date);
    if (date) setDetailOpen(true);
  };

  const isFutureSelectedDate = selectedDate
    ? startOfDay(selectedDate) > startOfDay(today)
    : false;

  const getDayStatus = (date: Date) => {
    const key = format(date, "yyyy-MM-dd");
    const day = activities.get(key);
    if (day) {
      if (day.hasIn && day.hasOut) return "In + Out";
      if (day.hasIn) return "Stock In";
      if (day.hasOut) return "Stock Out";
    }
    return null;
  };

  return (
    <>
      <div className="border border-border rounded-lg p-5 bg-card shrink-0 w-full lg:w-[480px] mr-auto translate-x-0 sm:translate-x-[-36px]">
        <Calendar
          mode="single"
          showOutsideDays={false}
          selected={selectedDate}
          onSelect={handleSelect}
          month={month}
          onMonthChange={setMonth}
          className="p-0 pointer-events-auto"
          classNames={{
            caption_label: "text-base mb-4 mt-1 ml-8 sm:ml-6 font-semibold",
            nav_button: "h-9 w-9 -mt-2 ml-4",
            nav_button_next: "absolute right-0 translate-x-7 sm:translate-x-0",

            /* ⬆ bigger weekday names */
            head_cell:
              "text-muted-foreground ml-1 rounded-md w-14 font-semibold text-base text-center",

            /* ⬆ bigger cells */
            cell: "h-14 w-14 p-0 relative ml-1 flex items-center justify-center",

            day: "h-[52px] w-[52px] sm:h-14 sm:w-14 p-0 text-base font-medium aria-selected:opacity-100 flex items-center justify-center",
          }}
          components={{
            DayContent: ({ date }) => {
              const status = getDayStatus(date);
              return (
                <div className="flex h-full w-full flex-col items-center justify-center leading-tight">
                  {/* ⬆ much bigger date number */}
                  <span className="text-[20px] font-semibold">
                    {date.getDate()}
                  </span>

                  {status ? (
                    <span className="mt-0.5 text-[10px] font-medium">
                      {status}
                    </span>
                  ) : null}
                </div>
              );
            },
          }}
          modifiers={{
            stockIn: Array.from(activities.entries())
              .filter(([, v]) => v.hasIn && !v.hasOut)
              .map(([d]) => new Date(d)),
            stockOut: Array.from(activities.entries())
              .filter(([, v]) => v.hasOut && !v.hasIn)
              .map(([d]) => new Date(d)),
            stockBoth: Array.from(activities.entries())
              .filter(([, v]) => v.hasIn && v.hasOut)
              .map(([d]) => new Date(d)),
            today,
          }}
          modifiersClassNames={{
            today: "ring-1 sm:ring-2 ring-muted-foreground ring-offset-background",
            stockIn: "bg-stock-in text-primary-foreground font-bold",
            stockOut: "bg-stock-out text-primary-foreground font-bold",
            stockBoth:
              "!bg-stock-both aria-selected:!bg-stock-both hover:!bg-stock-both focus:!bg-stock-both text-primary-foreground font-bold -translate-x-2 sm:translate-x-0",
          }}
        />

        <div className="flex items-center gap-4 justify-center text-xs mt-4 pt-4 border-t border-border">
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-stock-in" />
            Stock In
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-stock-out" />
            Stock Out
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-stock-both" />
            In + Out
          </span>
        </div>
      </div>

      <Dialog open={detailOpen} onOpenChange={setDetailOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-display">
              {selectedDate ? format(selectedDate, "dd MMM yyyy") : "Details"}
            </DialogTitle>
          </DialogHeader>

          {isFutureSelectedDate ? (
            <p className="text-muted-foreground text-sm">
              This date is not come yet.
            </p>
          ) : selectedDateTxs.length === 0 ? (
            <p className="text-muted-foreground text-sm">
              No transactions on this date.
            </p>
          ) : (
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {selectedDateTxs.map((tx) => {
                const chem = chemicals.find((c) => c.id === tx.chemicalId);
                return (
                  <div
                    key={tx.id}
                    className={cn(
                      "flex items-center justify-between p-3 rounded-lg text-sm",
                      tx.type === "in" ? "bg-stock-in/10" : "bg-stock-out/10",
                    )}
                  >
                    <span className="font-medium">
                      {chem?.name ?? "Unknown"}
                    </span>
                    <span
                      className={cn(
                        "font-bold",
                        tx.type === "in" ? "text-stock-in" : "text-stock-out",
                      )}
                    >
                      {tx.type === "in" ? "+" : "-"}
                      {tx.quantity} {chem?.unit}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
