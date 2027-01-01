# Publishing a release comparison

Two comparisons may finish in either order. Each stages a private checkout, builds the CLI, writes a unique report directory, checks the pin again and renames a completed report over `dist/candidate.json`. Readers follow that report's `directory` for the matching diff and impact map. A failed run can leave its private directory but cannot publish. Last successful rename wins.

The finite [model](ReleaseReport.tla) starts with no report, allows failure before publication and checks 26 states for two writers. The [negative control](ReleaseReportBroken.cfg) permits publication before verification. It reaches `CompleteOnly` at depth 3. This models completion and reference identity. It assumes unique directories and atomic same-filesystem rename. It does not model Git, npm, crashes during filesystem recovery or someone editing a completed report. Deliberately changing the pin after verification leaves a report for its recorded version.

An independent review found that replacing three paths separately could briefly expose incomplete links. An actual Blood build also rejected symbolic links under `dist`. Use regular files and publish a single pointer instead. Run `node tools/models.mjs` to replay the model and control.
