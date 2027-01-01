"""Stage the rejected-draft experiment privately and check its saved counters."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import tarfile
import tempfile

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
BASE = '16bd565343064c7f134cd69a70dd234103a292dd'


def sha(data):
    return hashlib.sha256(data).hexdigest()


def probe(eager, trial, source):
    # Compile both selectors into the same probe. Placement and the eager
    # writer are deliberately shared so only the decision to emit can vary.
    parts = ['namespace siren\n']
    for code, name in [(eager, 'eager'), (trial, 'trial')]:
        for start, stop in [('flow_render_graph', 'flow_width'), ('flow_fit', 'flow_draw')]:
            selection = code[code.index('priv fn '+start+'('):code.index('priv fn '+stop+'(')]
            for symbol in ('flow_render_graph', 'flow_wrap_fit', 'flow_fit'):
                selection = selection.replace(symbol+'(', name+'_'+symbol+'(')
            parts.append(selection.replace('flow_draw(mut ', name+'_draw(mut ')
                                  .replace('flow_retry(mut ', 'trial_retry(mut '))
    parts.append('''
priv fn eager_draw(mut g:FlowGraph)->str {
    let out=flow_draw(mut g)
    dbg("eager width=${flow_width(out)} bytes=${out.len()}")
    move out
}

priv fn trial_draw(mut g:FlowGraph)->str {
    let out=flow_draw(mut g)
    dbg("trial width=${flow_width(out)} bytes=${out.len()}")
    move out
}

priv fn trial_retry(mut g:FlowGraph,incumbent:f64,available:f64)->(f64,str) {
    let (w,out)=flow_retry(mut g,incumbent,available)
    dbg("trial width=$w bytes=${out.len()}")
    (w,move out)
}

test "trial viewport paint counters" {
    let src=preprocess(SOURCE)
    for width in [96.0f64,304.0,342.0,960.0] {
        dbg("host width=$width")
        dbg("BEGIN_EAGER")
        let old=eager_flow_render_graph(src,8.0,width,true,false)
        dbg("BEGIN_TRIAL")
        let new=trial_flow_render_graph(src,8.0,width,true,false)
        assert old==new && !new.is_empty()
        dbg("result bytes=${new.len()}")
    }
}
'''.replace('SOURCE', source))
    return ''.join(parts)


def stage(work, run_tests):
    # Materialize only the pinned Blood package, with a private git root so
    # git apply cannot follow a parent repository if TMPDIR is in a checkout.
    archive = subprocess.check_output(
        ['git', 'archive', BASE, 'main.blood', 'package.blood', 'src'], cwd=ROOT)
    tar = work/'source.tar'
    tar.write_bytes(archive)
    with tarfile.open(tar) as files:
        files.extractall(work, filter='data')
    subprocess.run(['git', 'init', '-q'], cwd=work, check=True)
    diagrams = work/'src/diagrams'
    selector = diagrams/'flow_render.blood'
    baseline = selector.read_text()
    subprocess.run(['git', 'apply', '--whitespace=error-all', HERE/'trial.patch'], cwd=work, check=True)
    if run_tests:
        version = subprocess.check_output(['blood', '-V'], stderr=subprocess.STDOUT, text=True)
        assert version.startswith('blood 0.0.30 ')
        subprocess.run(['blood', 'test', '-k', 'flow retry', '--engine', 'native'],
                       cwd=work, check=True, env={**os.environ, 'BLOOD_JOBS': '1'})
    fixture = (diagrams/'flow_issue_tests.blood').read_text()
    source = re.search(r'^    let source=("flowchart TD.+")$', fixture, re.M)[1]
    test = probe(baseline, selector.read_text(), source)
    (diagrams/'width_probe_tests.blood').write_text(test)
    for filename, hook, field in [('measurer', 'text', 'style'), ('inline', 'inline', 'field')]:
        path = work/'src/text'/(filename+'.blood')
        original = path.read_text()
        marker = '// Browser '+hook+' measurement hook'
        assert original.count(marker) == 1
        path.write_text(original.replace(marker, 'dbg("'+hook+'measure $size/$' + field + '/$text")'))
    return sha(test.encode())


def observations(log):
    def trace(part):
        return re.findall(r': ((?:text|inline)measure .*)$', part, re.M)

    def drafts(part):
        pairs = re.findall(r': (?:eager|trial) width=([.\d]+) bytes=(\d+)', part)
        return [int(float(w)) for w, _ in pairs], [int(n) for _, n in pairs]

    assert 'failed=0 skipped=0 refused=0' in log
    rows = []
    for section in log.split('host width=')[1:]:
        eager, trial = section.split('BEGIN_TRIAL')
        assert 'BEGIN_EAGER' in eager
        calls = trace(eager)
        assert calls and calls == trace(trial)
        widths, before = drafts(eager)
        trial_widths, after = drafts(trial)
        assert widths and widths == trial_widths
        assert all(n > 0 and m in (0, n) for n, m in zip(before, after, strict=True))
        selected = int(re.search(r'result bytes=(\d+)', trial)[1])
        assert selected > 0 and selected in after
        rows.append(dict(viewport=int(float(section.splitlines()[0])), widths=widths,
                         eagerBytes=before, trialBytes=after, resultBytes=selected,
                         hookCalls=len(calls), hookTraceSha256=sha('\n'.join(calls).encode())))
    assert len(rows) == 4
    return rows


def main():
    if not __debug__:
        raise RuntimeError('Do not disable assertions')
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--trace', type=Path, help='recheck an existing native test log without compiling')
    args = cli.parse_args()
    with tempfile.TemporaryDirectory(prefix='siren-width-') as directory:
        work = Path(directory)
        probe_hash = stage(work, not args.trace)
        if args.trace:
            log = args.trace.read_text()
        else:
            run = subprocess.run(['blood', 'test', '-k', 'trial viewport paint counters',
                                  '--engine', 'native', '--show-output'],
                                 cwd=work, env={**os.environ, 'BLOOD_JOBS': '1'}, text=True,
                                 stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
            log = run.stdout
            if run.returncode:
                raise RuntimeError(log)
    result = dict(baseline=BASE, patchSha256=sha((HERE/'trial.patch').read_bytes()),
                  probeSha256=probe_hash, cases=observations(log))
    print(json.dumps(result, indent=2))
    assert json.loads((HERE/'results.json').read_text()) == result


if __name__ == '__main__':
    main()
