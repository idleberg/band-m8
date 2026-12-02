# 07: Orders split by year

**What to build:** Orders shows one table per year, each under a heading with the year, so a long history reads in chunks rather than one endless list.

- **Year:** an order item goes under the year its Date column shows, in local time like the date itself. All items of an order share its date, so an order never spans two tables.
- **Order of years:** newest year first. Only sorting by Date ascending puts the oldest first. Sorting by any other column sorts the rows within each year, and the years stay newest first.
- **Sorting:** every table has its own header row, and they share one sort, so clicking a heading in any of them sorts all of them.
- **Selection:** each table has its own select-all, which ticks or unticks only that year's rows. Ticked rows in other years stay as they are, and Mark selected shipped covers every ticked row, whichever year it's in.
- **Count:** the pinned count row keeps counting across all years, as today.
- **Empty:** a year with no rows shown, after filtering, gets no heading or table. With no rows at all, nothing shows under the count row.

The heading shows even when every row is in one year, so the layout doesn't change as filters narrow. The year headings scroll with the tables, under the pinned block. Merch has no dates and stays one table.

**Blocked by:** 01, 04, 06

**Status:** ready-for-agent

- [ ] Orders shows a heading and a table per year that has rows shown, newest year first
- [ ] An order item sits under the year of its Date column, in local time, and an order's items stay in one table
- [ ] Sorting by Date ascending puts the oldest year first; sorting by any other column keeps the years newest first and sorts within each
- [ ] Clicking a heading in any table sorts every table, and each announces the sorted column
- [ ] Each table's select-all ticks and unticks only its own rows, leaving other years' ticks as they were
- [ ] Mark selected shipped ships ticked rows from every year
- [ ] The count row counts all rows shown across years, and the selected count across years
- [ ] Filtering out a year's rows removes its heading and table; with no rows, no table shows
- [ ] Each table has an accessible name with its year, and the year headings sit under the page's hidden Orders heading
- [ ] Merch is unchanged
- [ ] A test covers splitting rows into years in both Date directions and under another column's sort
