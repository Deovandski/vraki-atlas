/** The colours of the Mail page's map, by days. The colours themselves are in src/styles/mail.css (.band-<id>). */
export const BANDS = [
  { id: 'home', upTo: 0, label: 'Sent from here' },
  { id: 'near', upTo: 3, label: '1 to 3 days' },
  { id: 'week', upTo: 7, label: '4 to 7 days' },
  { id: 'far', upTo: 14, label: '8 to 14 days' },
  { id: 'edge', upTo: Infinity, label: '15 days or more' },
];
export const bandOf = (days: number): string => BANDS.find((b) => days <= b.upTo)!.id;
