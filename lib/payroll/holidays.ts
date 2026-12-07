export interface PublicHoliday {
  date: string; // YYYY-MM-DD
  title: string;
  region: "India" | "Manipur" | "Custom";
  category: "india_holiday" | "manipur_holiday" | "bandh" | "institute_off";
  paidDayOff: boolean;
  isCustom?: boolean;
  id?: string;
}

// Preloaded India National & Manipur State Holidays (2025 - 2027)
export const PRELOADED_HOLIDAYS: PublicHoliday[] = [
  // 2025
  { date: "2025-01-26", title: "Republic Day", region: "India", category: "india_holiday", paidDayOff: true },
  { date: "2025-03-14", title: "Yaoshang / Holi", region: "Manipur", category: "manipur_holiday", paidDayOff: true },
  { date: "2025-03-30", title: "Sajibu Nongma Panba (Cheiraoba)", region: "Manipur", category: "manipur_holiday", paidDayOff: true },
  { date: "2025-04-18", title: "Good Friday", region: "India", category: "india_holiday", paidDayOff: true },
  { date: "2025-04-23", title: "Khongjom Day", region: "Manipur", category: "manipur_holiday", paidDayOff: true },
  { date: "2025-06-27", title: "Kang (Rath Yatra)", region: "Manipur", category: "manipur_holiday", paidDayOff: true },
  { date: "2025-08-13", title: "Patriots' Day", region: "Manipur", category: "manipur_holiday", paidDayOff: true },
  { date: "2025-08-15", title: "Independence Day", region: "India", category: "india_holiday", paidDayOff: true },
  { date: "2025-10-02", title: "Gandhi Jayanti", region: "India", category: "india_holiday", paidDayOff: true },
  { date: "2025-10-20", title: "Diwali", region: "India", category: "india_holiday", paidDayOff: true },
  { date: "2025-10-23", title: "Ningol Chakouba", region: "Manipur", category: "manipur_holiday", paidDayOff: true },
  { date: "2025-12-25", title: "Christmas Day", region: "India", category: "india_holiday", paidDayOff: true },

  // 2026
  { date: "2026-01-01", title: "New Year's Day / Gaan-Ngai", region: "Manipur", category: "manipur_holiday", paidDayOff: true },
  { date: "2026-01-26", title: "Republic Day", region: "India", category: "india_holiday", paidDayOff: true },
  { date: "2026-03-04", title: "Yaoshang (Manipur Holi)", region: "Manipur", category: "manipur_holiday", paidDayOff: true },
  { date: "2026-03-19", title: "Sajibu Nongma Panba (Cheiraoba)", region: "Manipur", category: "manipur_holiday", paidDayOff: true },
  { date: "2026-04-03", title: "Good Friday", region: "India", category: "india_holiday", paidDayOff: true },
  { date: "2026-04-23", title: "Khongjom Day", region: "Manipur", category: "manipur_holiday", paidDayOff: true },
  { date: "2026-07-16", title: "Kang (Rath Yatra)", region: "Manipur", category: "manipur_holiday", paidDayOff: true },
  { date: "2026-08-13", title: "Patriots' Day", region: "Manipur", category: "manipur_holiday", paidDayOff: true },
  { date: "2026-08-15", title: "Independence Day", region: "India", category: "india_holiday", paidDayOff: true },
  { date: "2026-10-02", title: "Gandhi Jayanti", region: "India", category: "india_holiday", paidDayOff: true },
  { date: "2026-10-25", title: "Mera Hou Chongba", region: "Manipur", category: "manipur_holiday", paidDayOff: true },
  { date: "2026-11-08", title: "Diwali", region: "India", category: "india_holiday", paidDayOff: true },
  { date: "2026-11-11", title: "Ningol Chakouba", region: "Manipur", category: "manipur_holiday", paidDayOff: true },
  { date: "2026-12-12", title: "Imoinu Iratpa", region: "Manipur", category: "manipur_holiday", paidDayOff: true },
  { date: "2026-12-25", title: "Christmas Day", region: "India", category: "india_holiday", paidDayOff: true },

  // 2027
  { date: "2027-01-26", title: "Republic Day", region: "India", category: "india_holiday", paidDayOff: true },
  { date: "2027-03-22", title: "Yaoshang (Manipur Holi)", region: "Manipur", category: "manipur_holiday", paidDayOff: true },
  { date: "2027-04-08", title: "Sajibu Nongma Panba (Cheiraoba)", region: "Manipur", category: "manipur_holiday", paidDayOff: true },
  { date: "2027-04-23", title: "Khongjom Day", region: "Manipur", category: "manipur_holiday", paidDayOff: true },
  { date: "2027-08-13", title: "Patriots' Day", region: "Manipur", category: "manipur_holiday", paidDayOff: true },
  { date: "2027-08-15", title: "Independence Day", region: "India", category: "india_holiday", paidDayOff: true },
  { date: "2027-10-02", title: "Gandhi Jayanti", region: "India", category: "india_holiday", paidDayOff: true },
  { date: "2027-10-29", title: "Diwali", region: "India", category: "india_holiday", paidDayOff: true },
  { date: "2027-12-25", title: "Christmas Day", region: "India", category: "india_holiday", paidDayOff: true },
];
