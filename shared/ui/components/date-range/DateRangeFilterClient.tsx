"use client";

import dayjs from "dayjs";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Button } from "@/shared/ui/primitives/button/Button";
import {
  detectRangePreset,
  formatDateInputValue,
  formatDateTimeTo12Digits,
  getCalendarRangeOptions,
  MIN_TIMING_DATE,
  rangePresetLabels,
  type RangePreset,
  toRangeByPreset,
} from "@/shared/lib/dateRange";

interface DateRangeFilterProps {
  startDate: string;
  endDate: string;
  minDate?: string;
  maxDate: string;
  onChangeRange: (startDate: string, endDate: string) => void;
}

const dateInput = "h-9 w-full min-w-0 cursor-pointer rounded-lg border border-[#D1D5DB] px-2 text-sm outline-none focus:border-primary sm:h-11 sm:px-3 sm:text-base";
const selectedPeriod = "aria-pressed:bg-emerald-50 aria-pressed:text-primary-active!";
const periodButton = "inline-flex h-9 min-w-11 items-center justify-center whitespace-nowrap rounded-lg! px-2.5! py-0! text-xs! font-semibold focus-visible:outline-2 focus-visible:outline-primary sm:px-4! sm:text-sm!";

export function DateRangeFilterClient({
  startDate,
  endDate,
  minDate = MIN_TIMING_DATE,
  maxDate,
  onChangeRange,
}: DateRangeFilterProps) {
  const detectedPreset = useMemo(
    () => detectRangePreset(startDate, endDate),
    [endDate, startDate]
  );
  const [isCustomSelected, setIsCustomSelected] = useState(false);
  const [isYearMenuOpen, setIsYearMenuOpen] = useState(false);
  const yearMenuRef = useRef<HTMLDivElement>(null);
  const yearButtonRef = useRef<HTMLButtonElement>(null);
  const yearMenuId = useId();
  const selectedPreset = isCustomSelected ? "custom" : detectedPreset;

  useEffect(() => {
    if (!isYearMenuOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !yearMenuRef.current?.contains(event.target)) {
        setIsYearMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsYearMenuOpen(false);
        yearButtonRef.current?.focus();
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isYearMenuOpen]);

  const startInputValue = useMemo(() => formatDateInputValue(startDate), [startDate]);
  const endInputValue = useMemo(() => formatDateInputValue(endDate), [endDate]);
  const calendarOptions = useMemo(
    () => getCalendarRangeOptions(minDate, maxDate),
    [minDate, maxDate]
  );
  const selectedCalendarOption = calendarOptions.find(
    (option) => option.startDate === startDate && option.endDate === endDate
  )?.value ?? "";

  const handlePresetClick = (preset: RangePreset) => {
    if (preset === "custom") {
      setIsCustomSelected(true);
      return;
    }

    setIsCustomSelected(false);
    const range = toRangeByPreset(preset, maxDate);
    onChangeRange(range.startDate, range.endDate);
  };

  const handleDateChange = (type: "start" | "end", value: string) => {
    setIsCustomSelected(true);

    const nextDate = dayjs(value);

    if (!nextDate.isValid()) return;

    const currentStart = dayjs(startInputValue || minDate);
    const currentEnd = dayjs(endInputValue || maxDate);

    const nextStart = type === "start" ? nextDate.startOf("day") : currentStart.startOf("day");
    const nextEnd = type === "end" ? nextDate.endOf("day") : currentEnd.endOf("day");

    if (nextStart.isAfter(nextEnd)) {
      if (type === "start") {
        onChangeRange(
          formatDateTimeTo12Digits(nextStart),
          formatDateTimeTo12Digits(nextStart.endOf("day"))
        );
      } else {
        onChangeRange(
          formatDateTimeTo12Digits(nextEnd.startOf("day")),
          formatDateTimeTo12Digits(nextEnd)
        );
      }
      return;
    }

    onChangeRange(formatDateTimeTo12Digits(nextStart), formatDateTimeTo12Digits(nextEnd));
  };

  return (
    <section className="timing-date-filter mb-4 rounded-xl border border-[#E5E7EB] bg-white p-3">
      <div className="grid grid-cols-2 gap-2">
        <label className="flex min-w-0 flex-col gap-1 text-sm">
          <span className="ml-1 font-medium">시작일</span>
          <input
            type="date"
            min={minDate}
            max={endInputValue || maxDate}
            value={startInputValue}
            onChange={(event) => handleDateChange("start", event.target.value)}
            className={dateInput}
          />
        </label>

        <label className="flex min-w-0 flex-col gap-1 text-sm">
          <span className="ml-1 font-medium">종료일</span>
          <input
            type="date"
            min={startInputValue || minDate}
            max={maxDate}
            value={endInputValue}
            onChange={(event) => handleDateChange("end", event.target.value)}
            className={dateInput}
          />
        </label>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-x-1.5 gap-y-2 sm:gap-x-2">
        {(Object.keys(rangePresetLabels) as RangePreset[]).map((preset) => {
          const isSelected = selectedPreset === preset;

          return (
            <div key={preset} className="flex items-center gap-1.5 sm:gap-2">
              <Button
                size="sm"
                variant="outline"
                color="muted"
                pressed={isSelected}
                className={`${periodButton} ${selectedPeriod}`}
                onClick={() => {
                  handlePresetClick(preset);
                }}
              >
                {rangePresetLabels[preset]}
              </Button>
              {preset === "custom" && (
                <div
                  ref={yearMenuRef}
                  className="relative"
                  onBlur={(event) => {
                    if (!event.currentTarget.contains(event.relatedTarget)) {
                      setIsYearMenuOpen(false);
                    }
                  }}
                >
                  <button
                    ref={yearButtonRef}
                    type="button"
                    aria-expanded={isYearMenuOpen}
                    aria-controls={yearMenuId}
                    onClick={() => setIsYearMenuOpen((open) => !open)}
                    className={`${periodButton} cursor-pointer`}
                  >
                    기간선택
                  </button>
                  {isYearMenuOpen && (
                    <div
                      id={yearMenuId}
                      aria-label="연도·반기 선택"
                      className="absolute right-0 top-full z-30 mt-2 max-h-64 w-40 overflow-y-auto rounded-xl border border-[#E5E7EB] bg-white p-1 shadow-sm"
                    >
                      {calendarOptions.map((option) => (
                        <button
                          key={option.value}
                          type="button"
                          aria-pressed={selectedCalendarOption === option.value}
                          onClick={() => {
                            setIsCustomSelected(true);
                            onChangeRange(option.startDate, option.endDate);
                            setIsYearMenuOpen(false);
                            yearButtonRef.current?.focus();
                          }}
                          className={`block min-h-11 w-full cursor-pointer rounded-lg px-3 py-2 text-left text-sm hover:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-primary ${selectedPeriod}`}
                        >
                          {option.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
