import { $, text, svg } from './dom';
import { countsOf, durationOf, formatDuration, Report, Suite } from './model';

const colors = Array.from(
  { length: 8 },
  (_, index) => `var(--series-${index + 1})`
);
// Duration heat: fast suites stay calm teal, slow ones warm toward coral.
// Bars and pie slices share it, so a suite has the same color in both charts.
const heat = (ratio: number) => {
  const t = Math.min(1, Math.max(0, (ratio - 0.1) / 0.9));
  return t <= 0.5
    ? `color-mix(in oklch, var(--heat-mid) ${(t * 200).toFixed(1)}%, var(--heat-low))`
    : `color-mix(in oklch, var(--heat-high) ${((t - 0.5) * 200).toFixed(1)}%, var(--heat-mid))`;
};
export function createCharts(
  data: Report,
  locate: (index: number) => Promise<void>
) {
  let execution = false,
    start = 1,
    end = data.testResults.length;
  const tooltip = $('chart-tooltip');
  const first = $<HTMLInputElement>('chart-from'),
    last = $<HTMLInputElement>('chart-to');
  for (const input of [first, last]) {
    input.min = '1';
    input.max = String(Math.max(1, end));
    input.disabled = !end;
  }
  first.value = '1';
  last.value = String(Math.max(1, end));
  function hide() {
    tooltip.hidden = true;
  }
  function tip(suite: Suite, index: number, event: Event) {
    tooltip.replaceChildren(
      text('strong', suite.testFilePath.replace(data.config.rootDir, '')),
      text('p', `Suite time ${formatDuration(durationOf(suite, execution))}`)
    );
    const counts = countsOf(suite);
    tooltip.append(
      text(
        'p',
        Object.entries(counts)
          .map(([key, value]) => `${value} ${key}`)
          .join(' · ')
      )
    );
    const timed = suite.testResults
      .map((test) => ({ name: test.title, time: test.duration || 0 }))
      .filter((test) => test.time > 0)
      .sort((a, b) => b.time - a.time);
    if (timed.length) {
      tooltip.append(text('p', 'Test duration ratio'));
      const chart = svg('svg', {
        viewBox: '0 0 300 24',
        role: 'img',
        'aria-label': 'Test duration ratio',
      });
      let x = 0;
      const sum = timed.reduce((n, t) => n + t.time, 0);
      timed.slice(0, 20).forEach((test, i) => {
        const width = (test.time / sum) * 300;
        const rect = svg('rect', {
          x,
          y: 0,
          width,
          height: 24,
          fill: colors[i % colors.length],
        });
        const title = svg('title');
        title.textContent = `${test.name}: ${formatDuration(test.time)}`;
        rect.append(title);
        chart.append(rect);
        x += width;
      });
      if (x < 299.9)
        chart.append(
          svg('rect', { x, y: 0, width: 300 - x, height: 24, fill: '#79879a' })
        );
      tooltip.append(chart);
    }
    tooltip.append(text('p', 'Select to locate this file'));
    tooltip.hidden = false;
    const rect = (event.currentTarget as Element).getBoundingClientRect();
    tooltip.style.left = `${Math.max(8, Math.min(rect.left, innerWidth - tooltip.offsetWidth - 8))}px`;
    tooltip.style.top = `${Math.max(8, Math.min(rect.bottom + 8, innerHeight - tooltip.offsetHeight - 8))}px`;
  }
  function interactive(node: Element, suite: Suite, index: number) {
    node.setAttribute('tabindex', '0');
    node.setAttribute('role', 'button');
    node.setAttribute('aria-label', `Locate ${suite.testFilePath}`);
    node.addEventListener('pointerenter', (event) => tip(suite, index, event));
    node.addEventListener('pointermove', (event) => tip(suite, index, event));
    node.addEventListener('focus', (event) => tip(suite, index, event));
    node.addEventListener('pointerleave', hide);
    node.addEventListener('blur', hide);
    node.addEventListener('click', () => {
      hide();
      void locate(index);
    });
    node.addEventListener('keydown', (event) => {
      const key = (event as KeyboardEvent).key;
      if (key === 'Enter' || key === ' ') {
        event.preventDefault();
        hide();
        void locate(index);
      }
      if (key === 'Escape') hide();
    });
  }
  function render() {
    const denominator = Math.max(1, data.testResults.length - 1);
    const selection = $('chart-selection');
    selection.style.left = `${((start - 1) / denominator) * 100}%`;
    selection.style.right = `${100 - ((end - 1) / denominator) * 100}%`;
    first.setAttribute(
      'aria-valuetext',
      `File ${start} of ${data.testResults.length}`
    );
    last.setAttribute(
      'aria-valuetext',
      `File ${end} of ${data.testResults.length}`
    );
    first.style.zIndex =
      start === end && end === data.testResults.length ? '3' : '1';
    const sorted = data.testResults
      .map((suite, index) => ({
        suite,
        index,
        time: durationOf(suite, execution),
      }))
      .sort((a, b) => b.time - a.time);
    const chosen = sorted.slice(start - 1, end);
    $('chart-range-label').textContent = sorted.length
      ? `Files ${start}–${end} of ${sorted.length}, ordered by duration`
      : 'No suite timing data';
    const bar = $('suite-chart');
    bar.replaceChildren();
    const max = Math.max(1, ...chosen.map((item) => item.time));
    for (let i = 0; i <= 4; i++) {
      const y = 20 + i * 45;
      bar.append(
        svg('line', {
          x1: 60,
          y1: y,
          x2: 790,
          y2: y,
          stroke: 'var(--line)',
          'stroke-dasharray': '3 6',
        })
      );
      const label = svg('text', {
        x: 52,
        y: y + 4,
        'text-anchor': 'end',
        fill: 'var(--muted)',
        'font-size': 11,
      });
      label.textContent = `${((max * (4 - i)) / 4 / 1000).toFixed(2)}s`;
      bar.append(label);
    }
    chosen.forEach(({ suite, index, time }, i) => {
      const width = 730 / Math.max(1, chosen.length),
        height = (time / max) * 180;
      const rect = svg('rect', {
        x: 60 + i * width + Math.min(2, width / 5),
        y: 200 - height,
        width: Math.max(0.2, width - Math.min(4, width / 3)),
        height: Math.max(1, height),
        fill: heat(sorted[0]?.time ? time / sorted[0].time : 0),
        rx: 2,
      });
      interactive(rect, suite, index);
      bar.append(rect);
    });
    const pie = $('timing-ratio');
    pie.replaceChildren();
    const sum = sorted.reduce((value, item) => value + item.time, 0);
    let angle = -Math.PI / 2;
    sorted.forEach(({ suite, index, time }) => {
      if (!time || !sum) return;
      const fill = heat(sorted[0].time ? time / sorted[0].time : 0);
      const fraction = time / sum,
        delta = fraction * Math.PI * 2,
        endAngle = angle + delta;
      let segment: Element;
      if (fraction > 0.999999)
        segment = svg('circle', {
          cx: 120,
          cy: 120,
          r: 100,
          fill,
        });
      else
        segment = svg('path', {
          d: `M120 120 L${120 + 100 * Math.cos(angle)} ${120 + 100 * Math.sin(angle)} A100 100 0 ${delta > Math.PI ? 1 : 0} 1 ${120 + 100 * Math.cos(endAngle)} ${120 + 100 * Math.sin(endAngle)} Z`,
          fill,
          stroke: 'var(--surface)',
          'stroke-width': 2,
        });
      interactive(segment, suite, index);
      pie.append(segment);
      angle = endAngle;
    });
    if (!sum) {
      const label = svg('text', {
        x: 120,
        y: 120,
        'text-anchor': 'middle',
        fill: 'var(--muted)',
      });
      label.textContent = 'No duration data';
      pie.append(label);
    }
    const slow = $('slowest');
    slow.replaceChildren();
    sorted.slice(0, 3).forEach(({ suite, index, time }) => {
      const item = text('div', '', 'bar-item');
      const button = text(
        'button',
        suite.testFilePath
          .replace(data.config.rootDir, '')
          .replace(/^[/\\]/, '')
      ) as HTMLButtonElement;
      button.title = suite.testFilePath;
      button.type = 'button';
      button.addEventListener('click', () => {
        void locate(index);
      });
      const track = text('div', '', 'bar-track'),
        fill = text('div', '', 'bar-fill');
      fill.style.width = `${sorted[0]?.time ? (time / sorted[0].time) * 100 : 0}%`;
      track.append(fill);
      item.append(button, track, text('span', `${time} ms`));
      slow.append(item);
    });
  }
  function range(event: Event) {
    const max = Math.max(1, data.testResults.length);
    let a = Math.max(1, Math.min(max, Number(first.value) || 1)),
      b = Math.max(1, Math.min(max, Number(last.value) || max));
    if (a > b) {
      if (event.target === first) b = a;
      else a = b;
    }
    start = a;
    end = b;
    first.value = String(a);
    last.value = String(b);
    render();
  }
  first.addEventListener('input', range);
  last.addEventListener('input', range);
  window.addEventListener('scroll', hide, true);
  window.addEventListener('resize', hide);
  render();
  return {
    update(value: boolean) {
      execution = value;
      render();
    },
  };
}
