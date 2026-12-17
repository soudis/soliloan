export type TemplateCommandArgs = {
  help: boolean;
  slug: string | null;
  destination: string | null;
};

export function parseTemplateCommandArgs(argv: string[]): TemplateCommandArgs {
  const options: TemplateCommandArgs = {
    help: false,
    slug: null,
    destination: null,
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') {
      options.help = true;
    } else if (arg === '--slug') {
      const value = argv[++i];
      if (!value || value.startsWith('-')) throw new Error('--slug requires a value');
      options.slug = value;
    } else if (arg === '--destination') {
      const value = argv[++i];
      if (!value || value.startsWith('-')) throw new Error('--destination requires a path');
      options.destination = value;
    } else if (arg === '--env') {
      const value = argv[++i];
      if (!value || value.startsWith('-')) throw new Error('--env requires a path');
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }

  return options;
}
