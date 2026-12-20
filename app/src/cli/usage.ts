export const USAGE = `Usage: crucible-dashboard [serve] [options]

Install the Crucible dashboard into a project, or serve an installed copy.

Commands:
  (default)               Copy the dashboard into the target project
  serve                   Serve the dashboard on 127.0.0.1

Options:
  --target <dir>          Project directory (default: current directory)
  --port <n>              Serve port (default: 3847)
  --catalog <path>        Offer catalog JSON path
  --force                 Serve without a harness lockfile
  -h, --help              Show this help

Install requires crucible-lock.json in the target. After install:

  node .crucible/dashboard/cli.js serve --target .
`;
