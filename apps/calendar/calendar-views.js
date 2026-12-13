(function (global) {
  "use strict";

  const DEFAULT_WEEKDAY_LABELS = ["日", "月", "火", "水", "木", "金", "土"];
  const DEFAULT_DAY_NUMBER_LABELS = Array.from({ length: 31 }, function (_, index) {
    return String(index + 1);
  });

  const defaultViewOptions = {
    firstDay: 0,
    typography: {
      fontFamily: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
      fontSize: "14px",
      weekdayTextColor: "#243436",
      weekendTextColor: "#a33826",
      holidayTextColor: "#cc0000",
      nthWeekdayTextColor: {
        1: null,
        2: null,
        3: null,
        4: null,
        5: null
      }
    },
    cell: {
      width: 32,
      height: 32,
      paddingX: 0,
      paddingY: 0,
      backgroundColor: "#ffffff",
      backgroundColors: {
        weekday: null,
        weekend: null,
        holiday: null,
        nthWeekday: {
          1: null,
          2: null,
          3: null,
          4: null,
          5: null
        }
      },
      border: {
        width: 1,
        style: "solid",
        color: "#e9ebe5",
        radius: 0
      }
    },
    labels: {
      yearMonthFormat: "{year}年 {month}月",
      weekdayLabels: DEFAULT_WEEKDAY_LABELS,
      dayNumberLabels: DEFAULT_DAY_NUMBER_LABELS
    }
  };

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function mergeDeep(target, source) {
    Object.keys(source || {}).forEach(function (key) {
      if (!Object.hasOwn(target, key)) return;
      const value = source[key];
      if (value && typeof value === "object" && !Array.isArray(value)) {
        if (!target[key] || typeof target[key] !== "object" || Array.isArray(target[key])) {
          target[key] = {};
        }
        mergeDeep(target[key], value);
      } else if (Array.isArray(value)) {
        target[key] = value.slice();
      } else {
        target[key] = value;
      }
    });
    return target;
  }

  const prepared = new WeakSet();
  function mergeOptions(options) {
    if (prepared.has(options)) {
      return options;
    }
    const merged = clone(defaultViewOptions);
    mergeDeep(merged, options || {});
    if (!merged.typography || typeof merged.typography !== "object") {
      merged.typography = clone(defaultViewOptions.typography);
    }
    if (!merged.typography.nthWeekdayTextColor || typeof merged.typography.nthWeekdayTextColor !== "object") {
      merged.typography.nthWeekdayTextColor = clone(defaultViewOptions.typography.nthWeekdayTextColor);
    }
    if (!merged.cell || typeof merged.cell !== "object") {
      merged.cell = clone(defaultViewOptions.cell);
    }
    if (!merged.cell.border || typeof merged.cell.border !== "object") {
      merged.cell.border = clone(defaultViewOptions.cell.border);
    }
    if (!merged.cell.backgroundColors || typeof merged.cell.backgroundColors !== "object") {
      merged.cell.backgroundColors = clone(defaultViewOptions.cell.backgroundColors);
    }
    if (!merged.cell.backgroundColors.nthWeekday || typeof merged.cell.backgroundColors.nthWeekday !== "object") {
      merged.cell.backgroundColors.nthWeekday = clone(defaultViewOptions.cell.backgroundColors.nthWeekday);
    }
    if (!merged.labels || typeof merged.labels !== "object") {
      merged.labels = clone(defaultViewOptions.labels);
    }
    if (!Array.isArray(merged.labels.weekdayLabels) || merged.labels.weekdayLabels.length !== 7) {
      merged.labels.weekdayLabels = defaultViewOptions.labels.weekdayLabels.slice();
    } else {
      merged.labels.weekdayLabels = merged.labels.weekdayLabels.slice(0, 7);
    }
    if (!Array.isArray(merged.labels.dayNumberLabels)) {
      merged.labels.dayNumberLabels = defaultViewOptions.labels.dayNumberLabels.slice();
    } else {
      const filled = defaultViewOptions.labels.dayNumberLabels.slice();
      merged.labels.dayNumberLabels.forEach(function (value, index) {
        if (index < 31 && value !== undefined && value !== null) {
          filled[index] = String(value);
        }
      });
      merged.labels.dayNumberLabels = filled;
    }
    prepared.add(merged);
    return merged;
  }

  function ensureMerged(options) {
    return prepared.has(options) ? options : mergeOptions(options);
  }

  function formatYearMonthLabel(formatString, year, month) {
    if (typeof formatString === "string" && formatString.length > 0) {
      return formatString.replace(/\{year\}/g, year).replace(/\{month\}/g, month);
    }
    return year + " / " + month;
  }

  function applyWeekdayLabelStyle(el, orientation, options) {
    const opt = ensureMerged(options);
    const cell = opt.cell;
    const typography = opt.typography;

    el.style.fontFamily = typography.fontFamily;
    el.style.fontSize = typography.fontSize;
    el.style.boxSizing = "border-box";
    const tag = (el.tagName || "").toLowerCase();
    if (tag === "th" || tag === "td") {
      el.style.display = "table-cell";
      el.style.textAlign = "center";
      el.style.verticalAlign = "middle";
    } else {
      el.style.display = "flex";
      el.style.alignItems = "center";
      el.style.justifyContent = "center";
      el.style.textAlign = "center";
    }

    if (orientation === "row") {
      el.style.height = cell.height + "px";
      el.style.minHeight = cell.height + "px";
      el.style.maxHeight = cell.height + "px";
    } else {
      el.style.width = cell.width + "px";
      el.style.minWidth = cell.width + "px";
      el.style.maxWidth = cell.width + "px";
    }

    el.style.padding = cell.paddingY + "px " + cell.paddingX + "px";
    el.style.borderStyle = cell.border.style;
    el.style.borderWidth = cell.border.width + "px";
    el.style.borderColor = cell.border.color;
    el.style.borderRadius = cell.border.radius + "px";
    el.style.backgroundColor = cell.backgroundColor;
  }

  function applyCellStyle(el, day, options) {
    const opt = ensureMerged(options);
    const cell = opt.cell;
    const typography = opt.typography;
    const tag = (el.tagName || "").toLowerCase();

    el.style.width = cell.width + "px";
    el.style.height = cell.height + "px";
    el.style.padding = cell.paddingY + "px " + cell.paddingX + "px";

    el.style.fontFamily = typography.fontFamily;
    el.style.fontSize = typography.fontSize;
    let backgroundColor = cell.backgroundColor;
    el.style.boxSizing = "border-box";
    el.style.borderStyle = cell.border.style;
    el.style.borderWidth = cell.border.width + "px";
    el.style.borderColor = cell.border.color;
    el.style.borderRadius = cell.border.radius + "px";
    el.style.textAlign = "center";
    if (tag === "td" || tag === "th") {
      el.style.display = "table-cell";
      el.style.verticalAlign = "middle";
    } else {
      el.style.display = "flex";
      el.style.alignItems = "center";
      el.style.justifyContent = "center";
    }

    let color = typography.weekdayTextColor;
    const backgroundColors = cell.backgroundColors || {};

    if (day.weekday === 0 || day.weekday === 6) {
      if (typography.weekendTextColor !== undefined && typography.weekendTextColor !== null) {
        color = typography.weekendTextColor;
      }
      if (backgroundColors.weekend !== undefined && backgroundColors.weekend !== null) {
        backgroundColor = backgroundColors.weekend;
      }
    }

    if (day.isHoliday) {
      if (typography.holidayTextColor !== undefined && typography.holidayTextColor !== null) {
        color = typography.holidayTextColor;
      }
      if (backgroundColors.holiday !== undefined && backgroundColors.holiday !== null) {
        backgroundColor = backgroundColors.holiday;
      }
    }

    const nth = day.weekdayIndexInMonth;
    if (nth && typography.nthWeekdayTextColor && typography.nthWeekdayTextColor[nth]) {
      color = typography.nthWeekdayTextColor[nth];
    }
    if (nth && backgroundColors.nthWeekday && backgroundColors.nthWeekday[nth] !== undefined && backgroundColors.nthWeekday[nth] !== null) {
      backgroundColor = backgroundColors.nthWeekday[nth];
    }

    el.style.color = color;
    el.style.backgroundColor = backgroundColor;
  }

  function getDayNumberLabel(dayNumber, options) {
    const opt = ensureMerged(options);
    const labels = opt.labels.dayNumberLabels;
    const index = Math.max(1, Math.min(31, dayNumber)) - 1;
    const label = labels[index];
    if (label === undefined || label === null) {
      return String(dayNumber);
    }
    return String(label);
  }

  function describe(el, year, month, day, options) {
    const label = year + "年" + month + "月" + day.date + "日　第" +
      day.weekdayIndexInMonth + options.labels.weekdayLabels[day.weekday] + "曜日";
    el.title = label + (day.holidayName ? "　" + day.holidayName : "");
    el.setAttribute("aria-label", el.title);
    el.dataset.weekday = day.weekday;
    el.setAttribute("role", "button");
    el.tabIndex = -1;
  }

  function renderGrid(container, yearData, options) {
    container.innerHTML = "";

    const mergedOptions = mergeOptions(options);

    yearData.months.forEach(function (month) {
      const monthWrapper = document.createElement("div");
      monthWrapper.className = "calendar-month-grid";

      const title = document.createElement("h2");
      title.textContent = formatYearMonthLabel(mergedOptions.labels.yearMonthFormat, yearData.year, month.month);
      monthWrapper.appendChild(title);
      monthWrapper.dataset.month = month.month;

      const table = document.createElement("table");
      table.setAttribute("aria-label", title.textContent);
      table.style.width = (mergedOptions.cell.width * 7) + "px";

      const thead = document.createElement("thead");
      const trHead = document.createElement("tr");
      const offset = mergedOptions.firstDay === 1 ? 1 : 0;
      const labels = mergedOptions.labels.weekdayLabels;
      labels.slice(offset).concat(labels.slice(0, offset)).forEach(function (label) {
        const th = document.createElement("th");
        th.textContent = label;
        applyWeekdayLabelStyle(th, "column", mergedOptions);
        trHead.appendChild(th);
      });
      thead.appendChild(trHead);
      table.appendChild(thead);

      const tbody = document.createElement("tbody");
      let tr = document.createElement("tr");
      let cellIndex = 0;

      const firstWeekday = (month.days[0].weekday - offset + 7) % 7;
      for (let i = 0; i < firstWeekday; i++) {
        const emptyTd = document.createElement("td");
        tr.appendChild(emptyTd);
        cellIndex++;
      }

      month.days.forEach(function (day) {
        if (cellIndex > 0 && cellIndex % 7 === 0) {
          tbody.appendChild(tr);
          tr = document.createElement("tr");
        }
        const td = document.createElement("td");
        td.dataset.year = String(yearData.year);
        td.dataset.month = String(month.month);
        td.dataset.day = String(day.date);
        td.classList.add("calendar-view-day");
        td.textContent = getDayNumberLabel(day.date, mergedOptions);

        applyCellStyle(td, day, mergedOptions);

        describe(td, yearData.year, month.month, day, mergedOptions);

        tr.appendChild(td);
        cellIndex++;
      });

      if (tr.children.length > 0) {
        while (tr.children.length < 7) {
          tr.appendChild(document.createElement("td"));
        }
        tbody.appendChild(tr);
      }

      table.appendChild(tbody);
      monthWrapper.appendChild(table);
      container.appendChild(monthWrapper);
    });
  }

  function renderRow(container, yearData, options) {
    container.innerHTML = "";

    const mergedOptions = mergeOptions(options);

    yearData.months.forEach(function (month) {
      const row = document.createElement("div");
      row.className = "calendar-row-month";

      const label = document.createElement("span");
      label.textContent = formatYearMonthLabel(mergedOptions.labels.yearMonthFormat, yearData.year, month.month);
      row.appendChild(label);

      const daysWrapper = document.createElement("div");
      daysWrapper.className = "calendar-row-days";

      month.days.forEach(function (day) {
        const cell = document.createElement("div");
        cell.className = "calendar-row-cell";
        cell.dataset.year = String(yearData.year);
        cell.dataset.month = String(month.month);
        cell.dataset.day = String(day.date);
        cell.classList.add("calendar-view-day");
        cell.textContent = getDayNumberLabel(day.date, mergedOptions);
        applyCellStyle(cell, day, mergedOptions);

        describe(cell, yearData.year, month.month, day, mergedOptions);

        daysWrapper.appendChild(cell);
      });

      row.appendChild(daysWrapper);
      container.appendChild(row);
    });
  }

  function renderColumn(container, yearData, options) {
    container.innerHTML = "";

    const wrapper = document.createElement("div");
    wrapper.className = "calendar-column-wrapper";

    const mergedOptions = mergeOptions(options);

    yearData.months.forEach(function (month) {
      const col = document.createElement("div");
      col.className = "calendar-column-month";

      const label = document.createElement("div");
      label.textContent = formatYearMonthLabel(mergedOptions.labels.yearMonthFormat, yearData.year, month.month);
      col.appendChild(label);

      month.days.forEach(function (day) {
        const cell = document.createElement("div");
        cell.className = "calendar-column-cell";
        cell.dataset.year = String(yearData.year);
        cell.dataset.month = String(month.month);
        cell.dataset.day = String(day.date);
        cell.classList.add("calendar-view-day");
        cell.textContent = getDayNumberLabel(day.date, mergedOptions);
        applyCellStyle(cell, day, mergedOptions);

        describe(cell, yearData.year, month.month, day, mergedOptions);

        col.appendChild(cell);
      });

      wrapper.appendChild(col);
    });

    container.appendChild(wrapper);
  }

  global.CalendarViews = {
    defaults: () => clone(defaultViewOptions),
    mergeOptions,
    renderGrid: renderGrid,
    renderRow: renderRow,
    renderColumn: renderColumn
  };
})(window);
