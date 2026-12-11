# New Project Quickstart

1. **Install dependencies**
   ```bash
   npm install
   ```
2. **Initialize a new project**
   ```bash
   npm run migration:new -- \
     --id my-project \
     --name "My Migration" \
     --source https://old-site.example/ \
     --old-brand "Old Brand" \
     --new-brand "New Brand" \
     --old-domain old-site.example \
     --new-domain new-site.example
   ```
3. **Run the pipeline**
   ```bash
   npm run migration:audit -- --config ./projects/my-project/project.yaml
   npm run migration:inspect -- --config ./projects/my-project/project.yaml
   npm run migration:crawl -- --config ./projects/my-project/project.yaml
   npm run migration:export -- --config ./projects/my-project/project.yaml
   npm run migration:rebrand -- --config ./projects/my-project/project.yaml --dry-run
   npm run migration:rebrand -- --config ./projects/my-project/project.yaml
   npm run migration:build -- --config ./projects/my-project/project.yaml
   npm run migration:compare -- --config ./projects/my-project/project.yaml
   npm run migration:test -- --config ./projects/my-project/project.yaml
   ```
4. **Or use the Web Control Panel**
   ```bash
   npm run studio:dev
   # Open http://localhost:4100
   ```
