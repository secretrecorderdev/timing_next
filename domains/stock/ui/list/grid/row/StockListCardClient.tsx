
import type { KospiStockItem } from "@/domains/stock/types/item";
import { formatStockIndustryLabel } from "@/shared/lib/stockIndustry";
import { TradeActionButtonsClient } from "@/shared/ui/components/trade/detail/actions/TradeActionButtonsClient";
import { Card } from "@/shared/ui/primitives/card/Card";

export function StockListCardClient({
  item,
  selected,
  onSelect,
}: {
  item: KospiStockItem;
  selected: boolean;
  onSelect: (item: KospiStockItem) => void;
}) {
  const industryLabel = formatStockIndustryLabel(item.sector, item.primaryIndustry);

  return (
    <Card
      className={`h-full cursor-pointer rounded-3xl border px-5 py-4 shadow-sm transition duration-200 ${
        selected
          ? "border-primary bg-primary/5"
          : "border-gray-200 hover:-translate-y-0.5 hover:border-primary/40 hover:bg-primary/5 hover:shadow-md"
      }`}
    >
      <div className="flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => onSelect(item)}
          className="min-w-0 flex-1 cursor-pointer text-left"
        >
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-lg font-semibold text-gray-900">
            <span>{item.baseName}</span>
            {industryLabel && <span className="text-sm font-medium text-gray-500">{industryLabel}</span>}
          </div>
          <div className="mt-1 text-sm font-medium text-gray-500">[{item.code}]</div>
        </button>
        <TradeActionButtonsClient code={item.code} className="grid shrink-0 grid-cols-2 justify-items-center gap-2 sm:flex sm:justify-end sm:gap-3" />
      </div>
    </Card>
  );
}
