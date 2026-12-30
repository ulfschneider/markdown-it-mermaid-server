# Preview of markdown-it-mermaid-server

Edit `test/preview.md` to try your own charts, and run `npm run preview` again.

## Flowchart with figcaption and alt text

```mermaid
flowchart LR
figcaption This is a figcaption with <code>HTML</code>
alt A flowchart from start to a decision with two options
A(["Start"]) --> B{"Decision"}
B --> C["Option A"] & D["Option B"]
```

## Sequence diagram with an alt block

```mermaid
sequenceDiagram
Alice->>Bob: How are you?
alt is sick
Bob->>Alice: Not so good
else is well
Bob->>Alice: Feeling fresh
end
```

## Class diagram

```mermaid
classDiagram
Animal <|-- Duck
Animal <|-- Fish
Animal : +int age
Duck : +swim()
```

## State diagram

```mermaid
stateDiagram-v2
[*] --> Draft
Draft --> Review
Review --> Draft
Review --> Published
Published --> [*]
```

## Entity relationship diagram

```mermaid
erDiagram
CUSTOMER ||--o{ ORDER : places
ORDER ||--|{ ITEM : contains
```

## Gantt chart

```mermaid
gantt
dateFormat YYYY-MM-DD
section Plugin
Rewrite :a1, 2026-01-01, 5d
Release :after a1, 2d
```

## Pie chart

```mermaid
pie
"Dogs" : 60
"Cats" : 30
"Birds" : 10
```

## Radar chart

```mermaid
radar-beta
axis m["Math"], s["Science"], e["English"], h["History"], g["Geography"], a["Art"]
curve a["Alice"]{85, 90, 80, 70, 75, 90}
curve b["Bob"]{70, 75, 85, 80, 90, 85}
max 100
min 0
```

## XY chart

```mermaid
xychart-beta
x-axis [Mon, Tue, Wed, Thu, Fri]
y-axis "Visitors" 0 --> 50
bar [10, 25, 18, 40, 32]
line [10, 25, 18, 40, 32]
```

## Sankey chart

```mermaid
sankey-beta
Solar,Electricity,30
Wind,Electricity,50
Electricity,Homes,45
Electricity,Industry,35
```

## Git graph

```mermaid
gitGraph
commit
branch feature
commit
checkout main
merge feature
```

## Mindmap

```mermaid
mindmap
  root((Charts))
    Flow
    Data
      Pie
      Radar
```

## Theme forest

```mermaid
%%{init: {"theme": "forest"}}%%
flowchart LR
A["Start"] --> B["End"]
```

## A broken chart

This one is broken on purpose. It has to show the chart definition instead of a chart.

```mermaid
flowchart LR
A[[[broken
```
