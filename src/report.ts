import {
  Tabulator,
  DataTreeModule,
  SortModule,
  FormatModule,
  ResizeTableModule,
} from 'tabulator-tables/dist/js/tabulator_esm.js';
import { $, text, link, safeUrl, richText, ansi, svg } from './dom';
import {
  Status,
  Counts,
  Row,
  Report,
  Suite,
  Test,
  emptyCounts,
  statusOf,
  countsOf,
  hasExecError,
  suiteStatus,
  durationOf,
  formatDuration,
} from './model';
import { createCharts } from './charts';

declare const REPORT_VERSION: string;
Tabulator.registerModule([
  DataTreeModule,
  SortModule,
  FormatModule,
  ResizeTableModule,
]);
function startReport(data: Report) {
  (window as any).realData = data;
  const options = data._reporterOptions;
  const relative = (path: string) =>
    path.startsWith(data.config.rootDir)
      ? path.slice(data.config.rootDir.length).replace(/^[/\\]/, '')
      : path;
  const totals = {
    passed: data.numPassedTests ?? 0,
    failed: data.numFailedTests ?? 0,
    skipped: data.numPendingTests ?? 0,
    todo: data.numTodoTests ?? 0,
  };
  if (data.numTotalTests === undefined)
    data.testResults.forEach((suite) => {
      const counts = countsOf(suite);
      for (const key of Object.keys(totals) as Status[])
        totals[key] += counts[key];
    });
  const total =
    data.numTotalTests ?? Object.values(totals).reduce((a, b) => a + b, 0);
  const initialLevel = options.enableMergeData ? options.dataMergeLevel : 0;
  let selected = 'all',
    expanded = options.expand,
    execution = false;
  let table: any, charts: ReturnType<typeof createCharts>;
  const grouping = new Map<string, number>();
  const mergeLevels = new Map<string, number>();
  const expansion = new Map<string, boolean>();
  let rebuilding = false,
    renderRevision = 0;
  let renderQueue = Promise.resolve();
  let searchTimer: ReturnType<typeof setTimeout>;
  const attachments = (row: Row) =>
    data.attachInfos?.[row.suite.testFilePath]?.[
      row.test?.fullName || 'jest-html-reporters-file-attach'
    ] || [];
  const reduceStatus = (counts: Counts): Status =>
    counts.failed
      ? 'failed'
      : counts.skipped
        ? 'skipped'
        : counts.todo
          ? 'todo'
          : 'passed';
  const combine = (rows: Row[]) =>
    rows.reduce((sum, row) => {
      for (const key of Object.keys(sum) as Status[])
        sum[key] += row.counts[key];
      return sum;
    }, emptyCounts());
  const matches = (counts: Counts, error: boolean, snapshotError = false) =>
    selected === 'all' ||
    (selected === 'execError'
      ? error
      : selected === 'noPass'
        ? error || snapshotError || counts.failed > 0 || counts.skipped > 0
        : selected === 'failed'
          ? error || snapshotError || counts.failed > 0
          : selected === 'passed'
            ? !error && !snapshotError && !counts.failed && !counts.skipped
            : counts[selected as Status] > 0);

  function buildRows(): Row[] {
    const query = $<HTMLInputElement>('search')
      .value.trim()
      .toLocaleLowerCase();
    const filterFiles = $<HTMLSelectElement>('filter-scope').value === 'files';
    return data.testResults.flatMap((suite, suiteIndex) => {
      const id = `suite-${suiteIndex}`,
        level =
          suite.testResults.length > 8
            ? (grouping.get(suite.testFilePath) ?? initialLevel)
            : 0;
      const error = hasExecError(suite);
      const snapshotError = !!suite.obsoleteSnapshots?.length;
      if (filterFiles && !matches(countsOf(suite), error, snapshotError))
        return [];
      const tests: Row[] = suite.testResults.flatMap((test, index) => {
        const counts = emptyCounts();
        if (statusOf(test) in counts) counts[statusOf(test)] = 1;
        if (
          !filterFiles &&
          !(selected === 'passed'
            ? statusOf(test) === 'passed'
            : matches(counts, false))
        )
          return [];
        if (
          query &&
          !`${suite.testFilePath} ${test.fullName} ${test.failureMessages.join(' ')}`
            .toLocaleLowerCase()
            .includes(query)
        )
          return [];
        const title = [...test.ancestorTitles.slice(level), test.title].join(
          ' › '
        );
        return [
          {
            id: `${id}-test-${index}`,
            name: title,
            kind: 'test',
            status: statusOf(test),
            counts,
            duration: test.duration || 0,
            count: 1,
            suite,
            test,
          },
        ];
      });
      const errorMatches =
        error &&
        matches(emptyCounts(), true) &&
        (!query ||
          `${suite.testFilePath} ${suite.failureMessage}`
            .toLocaleLowerCase()
            .includes(query));
      const snapshotMatches =
        snapshotError &&
        matches(emptyCounts(), false, true) &&
        (!query ||
          `${suite.testFilePath} Obsolete snapshots ${suite.obsoleteSnapshots!.join(' ')}`
            .toLocaleLowerCase()
            .includes(query));
      if (!tests.length && !errorMatches && !snapshotMatches) return [];
      const groups = new Map<string, Row>(),
        children: Row[] = [];
      tests.forEach((row) => {
        let target = children;
        row.test!.ancestorTitles.slice(0, level).forEach((name, index) => {
          const key = JSON.stringify(
            row.test!.ancestorTitles.slice(0, index + 1)
          );
          let group = groups.get(key);
          if (!group) {
            group = {
              id: `${id}-group-${key}`,
              name,
              kind: 'group',
              status: 'passed',
              counts: emptyCounts(),
              duration: 0,
              count: 0,
              suite,
              _children: [],
            };
            groups.set(key, group);
            target.push(group);
          }
          target = group._children!;
        });
        target.push(row);
      });
      const aggregate = (rows: Row[]) =>
        rows.forEach((row) => {
          if (row._children) {
            aggregate(row._children);
            row.counts = combine(row._children);
            row.status = reduceStatus(row.counts);
            row.count = row._children.reduce(
              (sum, child) => sum + child.count,
              0
            );
            row.duration = row._children.reduce(
              (sum, child) => sum + child.duration,
              0
            );
          }
        });
      aggregate(children);
      const counts = combine(tests);
      if (snapshotMatches)
        children.unshift({
          id: `${id}-obsolete-snapshots`,
          name: `Obsolete snapshots (${suite.obsoleteSnapshots!.length})`,
          kind: 'snapshot',
          status: 'failed',
          counts: emptyCounts(),
          duration: 0,
          count: 0,
          suite,
        });
      if (suite.testResults.length > 8)
        children.unshift({
          id: `${id}-settings`,
          name: 'File grouping',
          kind: 'settings',
          status: 'passed',
          counts: emptyCounts(),
          duration: 0,
          count: 0,
          suite,
        });
      return [
        {
          id,
          name: relative(suite.testFilePath),
          kind: 'suite',
          status: error || snapshotError ? 'failed' : reduceStatus(counts),
          counts,
          duration: durationOf(suite, execution),
          count: tests.length,
          suite,
          _children: children,
        } as Row,
      ];
    });
  }

  let noticeTimer: ReturnType<typeof setTimeout>;
  function showNotice(message: string) {
    clearTimeout(noticeTimer);
    $('notice').textContent = message;
    noticeTimer = setTimeout(() => {
      $('notice').textContent = '';
    }, 2400);
  }
  function commandFor(suite: Suite) {
    return `${options.testCommand ? `${options.testCommand.trimEnd()} ` : ''}./${relative(suite.testFilePath).replace(/\\/g, '/')}`;
  }
  async function copyCommand(suite: Suite) {
    const command = commandFor(suite);
    try {
      if (!navigator.clipboard?.writeText)
        throw new Error('Clipboard API unavailable');
      await navigator.clipboard.writeText(command);
      showNotice('Test command copied');
    } catch {
      const input = document.createElement('textarea');
      input.value = command;
      input.setAttribute('aria-label', 'Test command');
      input.style.position = 'fixed';
      input.style.top = '-1000px';
      document.body.append(input);
      input.select();
      const copied = document.execCommand('copy');
      input.remove();
      if (copied) showNotice('Test command copied');
      else {
        $('detail-title').textContent = 'Copy test command';
        $('detail-body').replaceChildren(
          text('p', 'Select and copy this command:'),
          text('pre', command)
        );
        $<HTMLDialogElement>('detail-dialog').showModal();
      }
    }
  }
  async function copyText(value: string, notice: string) {
    try {
      if (!navigator.clipboard?.writeText)
        throw new Error('Clipboard API unavailable');
      await navigator.clipboard.writeText(value);
      showNotice(notice);
    } catch {
      const input = document.createElement('textarea');
      input.value = value;
      input.setAttribute('aria-label', 'Text to copy');
      input.style.position = 'fixed';
      input.style.top = '-1000px';
      document.body.append(input);
      input.select();
      const copied = document.execCommand('copy');
      input.remove();
      showNotice(copied ? notice : 'Copy failed. Select the text manually.');
    }
  }
  function sourceLink(suite: Suite) {
    const base = options.urlForTestFiles?.replace(/\/$/, '');
    return base
      ? `${base}/${relative(suite.testFilePath).replace(/\\/g, '/').split('/').map(encodeURIComponent).join('/')}`
      : '';
  }
  function suiteSettings(row: Row) {
    const section = text('div', '', 'suite-settings');
    const level = grouping.get(row.suite.testFilePath) ?? initialLevel;
    const label = text('label', ''),
      toggle = document.createElement('input');
    toggle.type = 'checkbox';
    toggle.checked = level > 0;
    label.append(toggle, document.createTextNode('Merge Data'));
    const levelLabel = text('label', 'Merge Level: '),
      input = document.createElement('input');
    input.type = 'number';
    input.min = '1';
    input.max = '10';
    input.value = String(
      level ||
        mergeLevels.get(row.suite.testFilePath) ||
        Math.max(1, options.dataMergeLevel)
    );
    input.setAttribute('aria-label', 'Merge level for this file');
    levelLabel.hidden = !toggle.checked;
    levelLabel.append(input);
    toggle.addEventListener('change', () => {
      mergeLevels.set(row.suite.testFilePath, Number(input.value));
      grouping.set(
        row.suite.testFilePath,
        toggle.checked ? Number(input.value) : 0
      );
      void render();
    });
    input.addEventListener('change', () => {
      if (!input.checkValidity()) {
        input.reportValidity();
        return;
      }
      grouping.set(row.suite.testFilePath, Number(input.value));
      void render();
    });
    section.append(label, levelLabel);
    return section;
  }
  function appendSnapshotDetails(
    body: HTMLElement,
    filePath: string,
    keys: string[]
  ) {
    if (!keys.length) return;
    const section = text('section', '', 'snapshot-issues');
    section.append(
      text('h3', 'Obsolete snapshots'),
      text('p', relative(filePath)),
      text('pre', keys.join('\n')),
      text(
        'p',
        'These saved snapshots are no longer used by the current tests. Review and update the snapshot file.'
      )
    );
    body.append(section);
  }
  function initSnapshotNotice() {
    if (!data.obsoleteSnapshotFailure) return;
    $('snapshot-notice').hidden = false;
    $('snapshot-details').addEventListener('click', () => {
      $('detail-title').textContent = 'Obsolete snapshot issues';
      const body = $('detail-body');
      body.replaceChildren(
        text(
          'p',
          'Jest reported a failed run because saved snapshots are no longer used. Test-case results and counts are unchanged.'
        )
      );
      for (const entry of data.snapshot?.uncheckedKeysByFile || [])
        appendSnapshotDetails(body, entry.filePath, entry.keys);
      const removed = data.snapshot?.filesRemovedList || [];
      if (removed.length)
        body.append(
          text('h3', 'Snapshot files without matching tests'),
          text('pre', removed.map(relative).join('\n'))
        );
      if (!body.querySelector('pre'))
        body.append(
          text(
            'p',
            `${data.snapshot?.unchecked || 0} obsolete snapshots; ${data.snapshot?.filesRemoved || 0} snapshot files without matching tests.`
          )
        );
      $<HTMLDialogElement>('detail-dialog').showModal();
    });
  }
  function showDetails(row: Row) {
    $('detail-title').textContent =
      row.test?.fullName || relative(row.suite.testFilePath);
    const body = $('detail-body');
    body.replaceChildren(
      text(
        'p',
        `${row.status} · ${formatDuration(row.duration)} · ${relative(row.suite.testFilePath)}`
      )
    );
    if (row.kind === 'suite' || row.kind === 'snapshot')
      appendSnapshotDetails(
        body,
        row.suite.testFilePath,
        row.suite.obsoleteSnapshots || []
      );
    if (row.kind === 'snapshot') {
      $<HTMLDialogElement>('detail-dialog').showModal();
      return;
    }
    const failures =
      row.test?.failureMessages ||
      ([row.suite.failureMessage].filter(Boolean) as string[]);
    failures.forEach((message) => {
      const head = text('div', '', 'error-head');
      const copyError = text(
        'button',
        'Copy',
        'copy-error'
      ) as HTMLButtonElement;
      copyError.type = 'button';
      copyError.setAttribute('aria-label', 'Copy error message');
      copyError.addEventListener('click', () => {
        void copyText(message.replace(/\u001b\[[0-9;]*m/g, ''), 'Error copied');
      });
      head.append(text('h3', 'Error'), copyError);
      body.append(head, ansi(message));
    });
    // Console entries belong to their file. Do not repeat suite logs on every test case.
    const logs =
      row.kind === 'suite' && options.includeConsoleLog
        ? data.logInfoMapping?.[row.suite.testFilePath] || []
        : [];
    logs.forEach((log) => {
      const section = text('section', '', 'console-entry');
      section.append(
        text('h3', `Console · ${log.type || 'log'}`),
        ansi(log.message)
      );
      if (log.origin) section.append(text('pre', log.origin, 'log-origin'));
      body.append(section);
    });
    const items = [...attachments(row)].sort(
      (a, b) => (a.createTime || 0) - (b.createTime || 0)
    );
    items.forEach((attachment) => {
      const section = text('section', '', 'attachment');
      section.append(
        text('h3', attachment.filePath ? 'Attachment' : 'Message')
      );
      if (attachment.createTime)
        section.append(
          text('time', new Date(attachment.createTime).toLocaleString())
        );
      if (attachment.description)
        section.append(text('pre', attachment.description));
      const source = attachment.filePath,
        safe = source && safeUrl(source, true);
      if (source && !safe)
        section.append(text('p', `Unsupported attachment URL: ${source}`));
      else if (safe) {
        const extension = (
          attachment.extName ||
          safe.split(/[?#]/)[0].match(/\.[a-z0-9]+$/i)?.[0] ||
          ''
        ).toLowerCase();
        const isImage =
          /^data:image\//i.test(safe) ||
          [
            '.apng',
            '.avif',
            '.gif',
            '.jpg',
            '.jpeg',
            '.jfif',
            '.pjpeg',
            '.pjp',
            '.png',
            '.svg',
            '.webp',
            '.bmp',
            '.ico',
            '.cur',
            '.tiff',
            '.tif',
          ].includes(extension);
        const isVideo =
          /^data:video\//i.test(safe) ||
          [
            '.3gp',
            '.mpg',
            '.mpeg',
            '.mp4',
            '.m4v',
            '.m4p',
            '.ogv',
            '.ogg',
            '.mov',
            '.webm',
          ].includes(extension);
        // Remote media remains an explicit link; simply opening the HTML makes no network request.
        if (!/^https?:|^\/\//i.test(safe) && isImage) {
          const image = document.createElement('img');
          image.alt = attachment.description || 'Test attachment';
          image.src = safe;
          image.addEventListener('error', () =>
            image.replaceWith(
              text(
                'p',
                'This browser cannot preview the image. Use Open attachment.'
              )
            )
          );
          section.append(image);
        } else if (!/^https?:|^\/\//i.test(safe) && isVideo) {
          const video = document.createElement('video');
          video.controls = true;
          video.preload = 'metadata';
          video.src = safe;
          section.append(video);
        }
        const attachmentLink = link(
          /^data:/i.test(safe) ? 'Download attachment' : 'Open attachment',
          safe
        );
        if (attachmentLink instanceof HTMLAnchorElement && /^data:/i.test(safe))
          attachmentLink.download = `attachment${extension || ''}`;
        section.append(attachmentLink);
      }
      body.append(section);
    });
    if (!failures.length && !items.length && !logs.length)
      body.append(text('p', 'No errors, logs or attachments for this test.'));
    $<HTMLDialogElement>('detail-dialog').showModal();
  }
  function render(): Promise<void> {
    const revision = ++renderRevision;
    renderQueue = renderQueue.then(async () => {
      if (revision !== renderRevision) return;
      const rows = buildRows(),
        count = rows.reduce((sum, row) => sum + row.count, 0);
      $('visible-count').textContent =
        `${count.toLocaleString()} / ${total.toLocaleString()} tests · ${rows.length} file${rows.length === 1 ? '' : 's'}`;
      $('empty').hidden = !!rows.length;
      rebuilding = true;
      try {
        await table.replaceData(rows);
      } finally {
        rebuilding = false;
      }
    });
    return renderQueue;
  }
  function changeStatus(value: string) {
    selected = value;
    $<HTMLSelectElement>('status').value = value;
    document
      .querySelectorAll<HTMLButtonElement>('#summary button[data-status]')
      .forEach((button) =>
        button.setAttribute(
          'aria-pressed',
          String(button.dataset.status === value)
        )
      );
    return render();
  }
  async function locateSuite(index: number) {
    clearTimeout(searchTimer);
    $<HTMLInputElement>('search').value = '';
    await changeStatus('all');
    const row = table.getRow(`suite-${index}`);
    if (!row) return;
    row.treeExpand();
    await table.scrollToRow(row, 'top', false);
    $('table').scrollIntoView({ block: 'center' });
    row.getElement().querySelector('.tabulator-cell')?.focus();
  }
  function updateThemeControl(dark: boolean) {
    const button = $('theme');
    button.setAttribute('aria-pressed', String(dark));
    button.setAttribute(
      'aria-label',
      dark ? 'Switch to light theme' : 'Switch to dark theme'
    );
    const image = svg('svg', {
      viewBox: '0 0 24 24',
      width: 16,
      height: 16,
      'aria-hidden': 'true',
    });
    image.append(
      svg('path', {
        d: dark
          ? 'M12 3v2m0 14v2M3 12h2m14 0h2M5.6 5.6 7 7m10 10 1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4'
          : 'M20.5 14.2A8.5 8.5 0 0 1 9.8 3.5a8.5 8.5 0 1 0 10.7 10.7Z',
      })
    );
    if (dark) image.append(svg('circle', { cx: 12, cy: 12, r: 4 }));
    button.replaceChildren(
      image,
      text('span', dark ? 'Light theme' : 'Dark theme')
    );
  }
  function fileActions(row: Row) {
    const actions = text('span', '', 'file-actions');
    const copy = text(
      'button',
      '',
      'icon-button copy-command'
    ) as HTMLButtonElement;
    copy.type = 'button';
    copy.title = commandFor(row.suite);
    copy.setAttribute('aria-label', `Copy command for ${row.name}`);
    const copyIcon = svg('svg', {
      viewBox: '0 0 20 20',
      'aria-hidden': 'true',
    });
    copyIcon.append(svg('path', { d: 'M7 6V3h10v11h-3M3 6h11v11H3z' }));
    copy.append(copyIcon);
    copy.addEventListener('click', () => {
      void copyCommand(row.suite);
    });
    actions.append(copy);
    if (sourceLink(row.suite) && safeUrl(sourceLink(row.suite))) {
      const source = link('', sourceLink(row.suite), 'icon-button source-link');
      source.setAttribute('aria-label', `View source for ${row.name}`);
      source.title = 'View source';
      const sourceIcon = svg('svg', {
        viewBox: '0 0 20 20',
        'aria-hidden': 'true',
      });
      sourceIcon.append(
        svg('path', { d: 'M11 3h6v6M17 3l-8 8M8 4H3v13h13v-5' })
      );
      source.append(sourceIcon);
      actions.append(source);
    }
    return actions;
  }
  function initHeader() {
    $('page-title').textContent = options.pageTitle || 'Report';
    $('page-title').title = options.pageTitle || 'Report';
    document.title = options.pageTitle || 'Report';
    const logo = options.logoImg && safeUrl(options.logoImg, true);
    if (logo && /^data:image\//i.test(logo)) {
      $<HTMLImageElement>('logo').src = logo;
      $('logo').hidden = false;
    }
    $('project-link').hidden = options.hideIcon;
    const coverage =
      data.config.coverageLinkPath && safeUrl(data.config.coverageLinkPath);
    if (coverage) {
      const node = $<HTMLAnchorElement>('coverage');
      node.href = coverage;
      node.hidden = false;
    }
    document.documentElement.dataset.theme = options.darkTheme
      ? 'dark'
      : 'light';
    updateThemeControl(options.darkTheme);
    $('version').textContent = `Version ${REPORT_VERSION}`;
    const errors =
      data.numRuntimeErrorTestSuites ??
      data.testResults.filter(hasExecError).length;
    $('run-info').textContent =
      `${data.numTotalTestSuites ?? data.testResults.length} files · ${total.toLocaleString()} tests${errors ? ` · ${errors} execution error${errors === 1 ? '' : 's'}` : ''} · ${new Date(data.startTime).toLocaleString()}`;
    const infos: [string, unknown][] = [
      ['Start time', new Date(data.startTime).toLocaleString()],
      ['Elapsed time', formatDuration(data.endTime - data.startTime)],
      ['Root directory', data.config.rootDir],
      ['Max workers', data.config.maxWorkers ?? '—'],
    ];
    infos.forEach(([label, value], index) => {
      const item = text('div', '', 'info-item');
      item.dataset.field = ['start', 'elapsed', 'root', 'workers'][index];
      item.append(text('dt', label), text('dd', value));
      $('information').append(item);
    });
    (options.customInfos || []).forEach(({ title, value }, index) => {
      const item = text('div', '', 'info-item');
      if (index === 0) item.classList.add('first-custom-info');
      const dd = document.createElement('dd');
      dd.append(richText(value));
      item.append(text('dt', title), dd);
      $('information').append(item);
    });
  }
  function initSummary() {
    const labels: Record<string, string> = {
      passed: 'Passed',
      failed: 'Failed',
      skipped: 'Skipped',
      todo: 'Todo',
    };
    type Metric = {
      label: string;
      count: number;
      tone: string;
      denominator?: number;
      status?: string;
      match?: (suite: Suite) => boolean;
    };
    const suiteTotal = data.numTotalTestSuites ?? data.testResults.length;
    const metrics: Metric[] = [
      {
        label: 'Test suites total',
        count: suiteTotal,
        tone: 'primary',
        match: () => true,
      },
      { label: 'Tests total', count: total, tone: 'primary', status: 'all' },
      {
        label: 'Failed suites',
        count:
          data.numFailedTestSuites ??
          data.testResults.filter((suite) => suiteStatus(suite) === 'failed')
            .length,
        denominator: suiteTotal,
        tone: 'failed',
        match: (suite) => hasExecError(suite) || countsOf(suite).failed > 0,
      },
      {
        label: 'Failed tests',
        count: totals.failed,
        denominator: total,
        tone: 'failed',
        status: 'failed',
      },
      {
        label: 'Skipped suites',
        count:
          data.numPendingTestSuites ??
          data.testResults.filter((suite) => !!suite.skipped).length,
        denominator: suiteTotal,
        tone: 'skipped',
        match: (suite) => countsOf(suite).skipped > 0,
      },
      {
        label: 'Skipped tests',
        count: totals.skipped,
        denominator: total,
        tone: 'skipped',
        status: 'skipped',
      },
    ];
    if (totals.todo)
      metrics.push({
        label: 'Todo tests',
        count: totals.todo,
        denominator: total,
        tone: 'todo',
        status: 'todo',
      });
    const errors =
      data.numRuntimeErrorTestSuites ??
      data.testResults.filter(hasExecError).length;
    if (errors)
      metrics.push({
        label: 'Runtime error suites',
        count: errors,
        denominator: suiteTotal,
        tone: 'failed',
        match: hasExecError,
      });
    $('summary').style.setProperty('--metric-count', String(metrics.length));
    metrics.forEach((metric) => {
      const button = text(
        'button',
        '',
        `metric-card tone-${metric.tone}`
      ) as HTMLButtonElement;
      button.type = 'button';
      if (metric.status) {
        button.dataset.status = metric.status;
        button.setAttribute('aria-pressed', String(metric.status === 'all'));
      }
      const percent =
        metric.denominator === undefined
          ? ''
          : `${metric.denominator ? ((metric.count / metric.denominator) * 100).toFixed(2) : '0.00'}%`;
      button.append(
        text('small', percent, 'metric-percent'),
        text('strong', metric.count.toLocaleString(), 'metric-value'),
        text('span', metric.label, 'metric-label')
      );
      if (metric.status)
        button.addEventListener('click', () => {
          $<HTMLSelectElement>('filter-scope').value = 'tests';
          void changeStatus(metric.status!).then(() => {
            if (metric.status !== 'all') table.getRows()[0]?.treeExpand();
            $('details-title').scrollIntoView({ block: 'start' });
          });
        });
      else {
        const index = data.testResults.findIndex(metric.match!);
        button.disabled = index < 0;
        button.addEventListener('click', () => {
          void locateSuite(index);
        });
      }
      $('summary').append(button);
    });
    const rate = $('pass-rate');
    if (total) {
      const percent = ((totals.passed / total) * 100).toFixed(1);
      const bar = text('div', '', 'pass-rate-bar');
      bar.setAttribute('role', 'img');
      bar.setAttribute(
        'aria-label',
        `Pass rate ${percent}%: ${totals.passed} of ${total} tests passed`
      );
      for (const status of ['passed', 'failed', 'skipped', 'todo'] as const) {
        if (!totals[status]) continue;
        const part = text('span', '', status);
        part.style.width = `${(totals[status] / total) * 100}%`;
        bar.append(part);
      }
      rate.replaceChildren(
        text('span', 'Pass rate', 'pass-rate-label'),
        text('strong', `${percent}%`, 'pass-rate-value'),
        text(
          'span',
          `${totals.passed.toLocaleString()} / ${total.toLocaleString()} tests`,
          'pass-rate-detail'
        ),
        bar
      );
      rate.hidden = false;
    }
    const colors = {
      passed: 'var(--pass)',
      failed: 'var(--fail)',
      skipped: 'var(--skip)',
      todo: 'var(--todo)',
    };
    let x = 0;
    for (const [status, count] of Object.entries(totals)) {
      if (count) {
        const width = (count / Math.max(1, total)) * 600,
          rect = svg('rect', {
            x,
            y: 8,
            width,
            height: 28,
            fill: colors[status as Status],
            tabindex: 0,
            role: 'button',
            'aria-label': `${labels[status]}: ${count}`,
          });
        const title = svg('title');
        title.textContent = `${status}: ${count}`;
        rect.append(title);
        const choose = () => {
          $<HTMLSelectElement>('filter-scope').value = 'tests';
          void changeStatus(status);
        };
        rect.addEventListener('click', choose);
        rect.addEventListener('keydown', (event) => {
          if (['Enter', ' '].includes((event as KeyboardEvent).key)) {
            event.preventDefault();
            choose();
          }
        });
        $('outcomes').append(rect);
        x += width;
      }
      $('legend').append(text('span', `${labels[status]} ${count}`, status));
    }
    $('outcomes').setAttribute(
      'aria-label',
      Object.entries(totals)
        .map(([key, value]) => `${key}: ${value}`)
        .join(', ')
    );
  }
  function init() {
    initHeader();
    initSnapshotNotice();
    initSummary();
    table = new Tabulator('#table', {
      index: 'id',
      height: '80vh',
      rowFormatter: (row: any) => {
        const item: Row = row.getData();
        row.getElement().dataset.status = item.status;
        row.getElement().dataset.kind = item.kind;
      },
      layout: 'fitColumns',
      dataTree: true,
      dataTreeSort: false,
      dataTreeStartExpanded: (row: any) =>
        expansion.get(row.getData().id) ?? expanded,
      dataTreeChildIndent: 20,
      dataTreeElementColumn: 'name',
      placeholder: 'No matching tests',
      dataTreeExpandElement:
        '<button type="button" class="tree-button" aria-label="Expand row"><svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M4 2l4 4-4 4" fill="none" stroke="currentColor" stroke-width="1.5"/></svg></button>',
      dataTreeCollapseElement:
        '<button type="button" class="tree-button" aria-label="Collapse row"><svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.5"/></svg></button>',
      columns: [
        {
          title: 'File / group / test',
          field: 'name',
          minWidth: 290,
          widthGrow: 5,
          variableHeight: true,
          formatter: (cell: any) => {
            const row: Row = cell.getRow().getData();
            if (row.kind === 'settings') return suiteSettings(row);
            const node = text(
              'span',
              row.name,
              `name-cell ${row.kind === 'suite' ? 'suite-name' : ''}`
            );
            node.title = row.test?.fullName || row.name;
            if (row.kind === 'suite') {
              const wrap = text('span', '', 'file-name-wrap');
              wrap.append(node, fileActions(row));
              return wrap;
            }
            return node;
          },
        },
        {
          title: 'Tests',
          field: 'count',
          width: 90,
          hozAlign: 'right',
          sorter: 'number',
          formatter: (cell: any) =>
            cell.getRow().getData().kind === 'snapshot' ? '—' : cell.getValue(),
        },
        {
          title: 'Exec time',
          field: 'duration',
          width: 125,
          hozAlign: 'right',
          sorter: 'number',
          formatter: (cell: any) =>
            text(
              'span',
              cell.getRow().getData().kind === 'snapshot'
                ? '—'
                : formatDuration(cell.getValue()),
              'time-cell'
            ),
        },
        {
          title: 'Status',
          field: 'status',
          width: 185,
          variableHeight: true,
          formatter: (cell: any) => {
            const row: Row = cell.getRow().getData(),
              node = text('div', '', 'status-cell');
            if (row.kind === 'settings') return '';
            const executionError =
              row.kind === 'suite' && hasExecError(row.suite);
            const snapshotError =
              row.kind === 'snapshot' ||
              (row.kind === 'suite' && !!row.suite.obsoleteSnapshots?.length);
            const allPassed =
              row.counts.passed > 0 &&
              !row.counts.failed &&
              !row.counts.skipped &&
              !row.counts.todo;
            if (
              row.kind === 'test' ||
              executionError ||
              snapshotError ||
              allPassed
            )
              node.append(
                text(
                  'span',
                  snapshotError
                    ? 'Snapshot error'
                    : executionError
                      ? 'Exec error'
                      : row.kind !== 'test' && allPassed
                        ? `All passed ${row.counts.passed}`
                        : row.status,
                  `status-pill ${row.status}`
                )
              );
            if (
              row.kind !== 'test' &&
              !executionError &&
              !snapshotError &&
              !allPassed
            ) {
              const counts = text('small', '', 'status-counts');
              for (const [key, value] of Object.entries(row.counts))
                if (value)
                  counts.append(
                    text('span', `${value} ${key}`, `count-badge ${key}`)
                  );
              node.append(counts);
            }
            return node;
          },
        },
        {
          title: 'Action',
          width: 110,
          headerSort: false,
          formatter: (cell: any) => {
            const row: Row = cell.getRow().getData();
            const hasInfo =
              row.kind === 'snapshot' ||
              (row.kind === 'suite' && !!row.suite.obsoleteSnapshots?.length) ||
              !!(row.kind === 'test'
                ? row.test?.failureMessages.length
                : row.suite.failureMessage) ||
              !!attachments(row).length ||
              (row.kind === 'suite' &&
                options.includeConsoleLog &&
                !!data.logInfoMapping?.[row.suite.testFilePath]?.length);
            if (row.kind === 'settings' || row.kind === 'group' || !hasInfo)
              return '';
            const node = text('div', '', 'row-actions');
            const button = text(
              'button',
              'Info',
              'details-button'
            ) as HTMLButtonElement;
            const icon = svg('svg', {
              viewBox: '0 0 20 20',
              'aria-hidden': 'true',
            });
            icon.append(
              svg('circle', { cx: 10, cy: 10, r: 7 }),
              svg('path', { d: 'M10 9v5M10 6v.1' })
            );
            button.prepend(icon);
            if (row.status === 'failed') button.classList.add('is-error');
            button.type = 'button';
            button.setAttribute('aria-label', `Info for ${row.name}`);
            button.addEventListener('click', () => showDetails(row));
            node.append(button);
            return node;
          },
        },
      ],
    });
    table.on('tableBuilt', () => {
      void render();
    });
    table.on('dataTreeRowExpanded', (row: any) => {
      if (!rebuilding) expansion.set(row.getData().id, true);
    });
    table.on('dataTreeRowCollapsed', (row: any) => {
      if (!rebuilding) expansion.set(row.getData().id, false);
    });
    charts = createCharts(data, locateSuite);
    $('search').addEventListener('input', () => {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => {
        void render();
      }, 120);
    });
    $('status').addEventListener('change', (event) => {
      void changeStatus((event.target as HTMLSelectElement).value);
    });
    $('filter-scope').addEventListener('change', () => {
      void render();
    });
    $('expand').addEventListener('click', () => {
      expanded = true;
      expansion.clear();
      void render();
    });
    $('collapse').addEventListener('click', () => {
      expanded = false;
      expansion.clear();
      void render();
    });
    $('execution-time').addEventListener('change', () => {
      execution = $<HTMLInputElement>('execution-time').checked;
      charts.update(execution);
      void render();
    });
    $('reset').addEventListener('click', () => {
      clearTimeout(searchTimer);
      expanded = options.expand;
      expansion.clear();
      grouping.clear();
      mergeLevels.clear();
      execution = false;
      $<HTMLInputElement>('execution-time').checked = false;
      charts.update(false);
      table.clearSort();
      $<HTMLInputElement>('search').value = '';
      $<HTMLSelectElement>('filter-scope').value = 'files';
      void changeStatus('all');
    });
    $('theme').addEventListener('click', () => {
      const dark = document.documentElement.dataset.theme !== 'dark';
      document.documentElement.dataset.theme = dark ? 'dark' : 'light';
      updateThemeControl(dark);
      table.redraw(true);
    });
    const dialog = $<HTMLDialogElement>('detail-dialog');
    $('close-dialog').addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', (event) => {
      const rect = dialog.getBoundingClientRect();
      if (
        event.target === dialog &&
        (event.clientX < rect.left ||
          event.clientX > rect.right ||
          event.clientY < rect.top ||
          event.clientY > rect.bottom)
      )
        dialog.close();
    });
    const updateBackTop = () => {
      $('back-top').hidden = window.scrollY < 320;
    };
    updateBackTop();
    window.addEventListener('scroll', updateBackTop, { passive: true });
    $('back-top').addEventListener('click', () =>
      window.scrollTo({
        top: 0,
        behavior: matchMedia('(prefers-reduced-motion: reduce)').matches
          ? 'instant'
          : 'smooth',
      })
    );
    (window as any).reportViewer = {
      table,
      getVisibleData: () => table.getData(),
      locateSuite,
      ready: true,
    };
  }
  init();
}
const inlineData = document.getElementById('report-data')?.textContent?.trim();
if (inlineData) startReport(JSON.parse(inlineData));
else {
  (window as any).jest_html_reporters_callback__ = startReport;
  const script = document.createElement('script');
  script.src = './<<<JEST-HTML-REPLACE-PLACEHOLDER>>>/result.js';
  script.onerror = () => {
    $('visible-count').textContent =
      'Unable to load report data. Keep the resource directory beside this HTML file.';
  };
  document.body.append(script);
}
