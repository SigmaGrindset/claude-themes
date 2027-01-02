# claude.ai page reference

Captured 2026-12-29 from Antonio's signed-in Chrome, with the account in dark mode. Tag names, attributes and variables only, no text. claude.ai changes often, so treat this as a snapshot.

## Nesting: chat page

```
html.cds-root[data-mode][data-theme=claude]
 body.bg-surface-1.text-primary.font-sans
  div#root > div[data-frame-hosted] > div[data-app-frame=true]
   aside.dframe-root[data-app-frame-sidebar=true]
    div.dframe-sidebar[data-testid=sidebar]
     header[data-sidebar-top-bar=true]
     nav.dframe-sidebar-body[data-nav-list]
      div.df-nav-scroll-box
       div.df-nav-pinned-header                      not always there
       div.dframe-nav-scroll                         the part that scrolls. Rows: .sb-row[data-row], current: [data-selected]
     footer[data-sidebar-account]
   div[data-stage=true][data-perf-region=main]
    div[data-column=true]
     div[data-shows=banners] > div.dframe-root.cds-root[data-mode] > main.dframe-content     other pages render in here
     main[data-page=true][data-holds-transcript=true][data-testid=chat-column]
      header[role=toolbar][data-testid=chat-header]  title, Share, activity, side panel button
      div[data-log=true][data-autoscroll-container=true][data-claude-chat-column=true]       the scrolling area
       div[data-testid=transcript-list][data-turns=true]
        div[data-rocksteady-sizer]
         div.shell-turn[data-testid=transcript-row][data-index]
          article[data-perf-row=human]
           div[data-cds=UserMessage] > div.cds-message-bubble > ... div[data-testid=user-message] > p
          article[data-perf-row=assistant]
           div[data-cds=AssistantMessage][data-testid=assistant-message][data-is-streaming]
            div[data-cds=TurnStatus]
            div[data-reply-words=true] > ... div[data-cds=Prose] > div.standard-markdown
             div[data-not-prose] > div[role=group] > ... pre.code-block__code > code
            div[data-testid=message-actions]
       div[data-chat-input-container=true]           message box, inside the scrolling area
        form[data-composer-card-holder=true] > fieldset[data-cds=ChatComposer][data-form=reply]
         div[data-cds-part=composer-card]
         div[data-cds=ChatComposerChin]              disclaimer and model picker, below the card
    span[data-control=Panel]
     aside[data-testid=activity-panel]
     div[data-testid=chat-side-pane][data-cds=Panel].bg-surface-1
```

`/projects` has the same frame, and its `main` fills the stage.

## Nesting: new chat page

```
main[data-page=true][data-new-page-scroll-column=true]
 header[role=toolbar]
  a[data-cds=Button][role=button]                 private chat, at the right
 div[data-greets=true] > div > div[data-testid=greeting] > div.flex.items-end.justify-center
  div.text-balance.text-center.font-voice         has the font size
   div.inline-block                               the spark icon
   span                                           the text
 div[data-log=true]
  div[data-chat-input-container=true]
   div[data-testid=notice-region-slot-shift]      always there
    div[data-cds=ChatComposerNotices] > div[role=status]
   form[data-composer-card-holder=true] > fieldset[data-cds=ChatComposer][data-form=new]
    div[data-cds-part=composer-card]
    div[data-cds=ChatComposerChin]                project, model and mode, below the card
   span > div[data-below-box=true] > div
    div                                           empty, display none
    div                                           the inner part
     div                                          empty, 0px high
     section[data-cds=Collapsible][data-home-artifacts=true]
      div > h3 > button, a[data-cds=Button]       heading and link
      div > ul[role=list] > li > div[data-cds=Card]
    div                                           empty, display none
```

A private chat (`/new?incognito=true`) is the same page without the sidebar, in a frame of the main text color. After the form it has a `p[data-incognito-note]`.

## Nesting: Code page

claude.ai/code has no `[data-app-frame]`.

```
div[data-frame-hosted] > div > div[data-stage] > div[data-column] > div[data-shows=banners]
 div.dframe-root.cds-root                          relative, as large as the stage
  aside.dframe-sidebar                             absolute, inset 0, 288px wide, with a 1px line at the right
   div[data-testid=sidebar]                        only the lower part of it, 41px from the top
  main.dframe-content[role=main]                   absolute, inset 0, page color
   div.dframe-content-inner                        padding 0 0 0 288px
    [data-testid=primary-pane] div[data-route-outlet][data-holds-transcript]
```

`data-holds-transcript` is on a `div` here, and on `main` in a chat. There are two `.epitaxy-root`, one of them `display: contents`.

## Computed layout

Measured 2026-12-30 in a 1277 x 1262 window with the sidebar open, which leaves 989px for the chat page. These are claude.ai's own values, without a theme, as far as they matter for styling.

### Frame

- `[data-app-frame]`: flow-root, `position: relative`, as large as the window. In a private chat it has a margin of 50px 8px 8px, a radius of 16px and no `aside`.
- The `aside` in it: floats at the left, relative, 288px wide, full height, see-through.
- Sidebar: `position: absolute` in the `aside`, inset 0, 288px wide, z-index 20, container name `df-sidebar` (container type normal). Its rows, `.sb-row`, have a radius of 8px.
- The list in it, `.dframe-nav-scroll`, has a solid background of its own on a screen with fewer than two pixels for each CSS pixel: `@media screen and (resolution <= 1.99x)`, while the root has `data-own-scroll-layers` and the `aside` `data-variant="web"`. The color is `--df-web-sidebar-bg`. A small badge at the account and a section that is being dragged use the same color. Read on 2027-01-02 from the styles that the sign-in page loads, which anyone can open. They hold many of the app's rules, but not all: those of the frame, the title bar, the message box and New chat are missing.
- A row is a link, or an `li` with a link in it. While either has `:focus-visible`, the row has claude.ai's focus ring as a `box-shadow`: `0 0 0 1px inset` and a glow.
- `body`: `overflow: hidden`. Nothing scrolls but the areas below.
- `[data-stage]`: flex, `position: relative`, `contain: size layout`. It takes the room next to the `aside`.

| Sidebar | Frame | What changes |
|---|---|---|
| Closed. Always at 700px and narrower | `data-shut`, `data-shut-bare`, `data-collapsed` | The `aside` is 0px wide, z-index 12. The sidebar is hidden and `inert`, as wide as before and 4px further left |
| Closed, with the pointer on the button at the top left | also `data-hovering` | The sidebar shows over the page, in its normal place |
| 620px and narrower | also `data-phone-sheet` | The sidebar is `position: fixed` and as large as the window, and out of view at the left until it is opened |

- Background colors of their own: `body` and the scrolling area. The other wrappers are see-through.
- Nothing from the frame down to a message or the message box is a container, and only the sidebar has a container name.

### Chat page

| Part | Size and spacing | Position and the rest |
|---|---|---|
| Chat page | fills the stage | flex column, relative |
| Title bar | 45px high, padding 8px 18px 9px 8px, gap 4px | relative, z-index 6, see-through |
| Title bar `::before` | 44px high, z-index -1 | `color-mix(in srgb, var(--ground) 85%, transparent)` with `backdrop-filter: blur(12px)`, and a 1px line in its last row. `--ground` is the page color |
| Scrolling area | 45px margin up and 45px padding on top, so it starts under the title bar | flex, `overflow: hidden auto`, `scrollbar-gutter: stable both-edges`, thin scrollbar of 10px with a see-through track |
| Message list | full width, padding 12px 12px 0 | flex |
| `[data-rocksteady-sizer]` | full width | relative |
| Row | `max-width: var(--transcript-width, 48rem)`, centered with margins | flow-root |
| Article, yours | same `max-width`, padding 24px 16px 0 | flow-root |
| Article, Claude's | same `max-width`, padding 8px 16px 0 | flow-root |
| Your bubble | `max-width: 85%`, padding 12px 16px, gap 8px, radius 6px | flex, relative, at the right edge |
| Reply text | full width of the article | grid. The text of a paragraph starts 4px in and ends 53px before the right edge. Tables and code take the full width |
| `[data-not-prose]` | margin of 1.5em on top, none at the start of a reply | `contain: layout paint` |
| Code card, `div[role=group]` in there | full width, 33px higher than the code for its header | relative, half see-through background |
| Code block, `pre` | padding 14px | the element around it scrolls sideways |
| Message box holder | full width, padding 24px on top, and on the sides what centers a box of 48rem | sticky at the bottom, z-index 5. The top 23px of its background are see-through |
| Message box form | full width of the holder | sticky, z-index 1, `contain: layout` |
| Message box card | 44px high with one line, padding 8px | relative, background of `--cds-surface-popover` |
| Message box footer | 40px high, padding 0 8px | flex |

- The round button that scrolls to the end reaches 4px into the message box holder.
- The bubble and the message box card don't take their radius from `--cds-message-bubble-radius` and `--cds-radius-composer`, because claude.ai sets both again further in. Sidebar rows (8px), code cards and the cards on New chat (4px) don't follow `--cds-radius` on the root either.
- The gutters of the scrolling area are 10px on each side. What is inside can still paint into them, such as a shadow. Only a visible scrollbar cuts it off.
- The message box card has two rows, so it is higher, in a window narrower than 620px.

### Panels

| | Inline style | Position |
|---|---|---|
| Activity panel, with a stage of about 800px and wider | `width: 17.5rem`, z-index 30 | Absolute, top 45px, right 0, bottom 0. The scrolling area gets a margin of 280px at the right, and the chat page and the title bar keep their width |
| The same, closed | the same | The same place, but hidden and `inert`, with `data-motion-rest`. No margin |
| Activity panel with a narrower stage | `width: 19.25rem`, z-index 30 | A card over the messages, at the top right, with a border of its own. While it closes it is relative and has another width |
| Side pane | | Relative, flex 1 1 0%, `overflow: hidden`, a 1px line at the left, a header of 45px in it. It takes half of the stage, and the chat page gets narrower |

### Your message

```
article[data-perf-row=human]
 i, span                                                       empty, not shown. The same in a reply
 h3.sr-only                                                    margin 0 0 -1px
 div[data-cds=UserMessage]                                     flex column, align-items flex-end, gap 8px
  div > div[data-cds=MessageAttachments]                       only with files: full width, flex, wraps, justify-content flex-end, gap 8px
  div.cds-message-bubble                                       missing if there is no text
   div.cds-message-foldable                                    folded: [data-cds-folded]
    div.cds-user-message-body > div[data-testid=user-message]  grid
     p.whitespace-pre-wrap
   button[data-testid=user-message-show-more]                  only for a long message
  div[data-testid=user-message-actions][role=toolbar]          24px high: time, Edit, Copy. Shown on hover
```

The bubble sets its own font size (16px), line height (26.88px), weight (400) and color, from `--cds-font-size-prose`, `--cds-leading-prose` and `--cds-text-primary`. It breaks long words. A long message is folded to 200px with `overflow: hidden` and a mask that fades it out. Files are cards of 148 x 64.

### A reply

```
article[data-perf-row=assistant]
 div[data-testid=assistant-message]                            flex column, gap 8px
  div                                                          flex column, gap 20px
   div[data-testid=TurnStatus]                                 one line above the reply, 28px high, margin -6px 0, 14px/20px text in the middle
   div[data-reply-words] > div > div[data-cds=Prose] > div.standard-markdown
    p                                                          padding 0 55px 0 4px
    h3                                                         16px/26.88px, weight 600, margin 24px 0 0, padding as p
    ul                                                         padding 0 55px 0 32px
    div.md-table-scroll > table                                full width, scrolls sideways itself
    blockquote                                                 margin 12px 0 0 8px, padding 0 0 0 16px, muted text
  div > div[data-testid=message-actions][role=toolbar]         24px high, shown on hover
```

Paragraphs, headings and tables have `contain: layout paint`, which cuts off what reaches out of them, such as a shadow. The line with `TurnStatus` can also come after some text, and then it isn't the first child.

Code in the text has 7.5% of the text color behind it.

### Editor for a sent message

The article then holds a nested `.cds-root` with the account's mode, `display: contents`, and in it `[data-cds=UserMessage][data-testid=message-edit-box]`. `[data-testid=user-message]` is gone. The bubble has the same size as before, with the color of `--cds-surface-1` and a focus ring. The nested root sets that variable again, so a value from the chat page doesn't reach the bubble. `textarea[data-cds=TextArea]` is see-through, inside `.cds-user-message-body`, with padding 0 16px and margin 0 -16px, so it is as wide as the bubble.

### New chat page

Measured 2026-12-30 in a 1500 x 900 window. From 900px up, the two margins above the box are about a third of the window's height.

- `main` is the scrolling area here, with the same gutters. It is a flex column and relative.
- Title bar: 45px high, padding 8px 8px 9px, margin 0 -8px 0 -10px, sticky, z-index 6, with the page color as its background. Whether it has a `::before` layer as in a chat is unknown. The button in it is 28px in size.
- `[data-greets]`: flex, 350px high, `overflow: hidden`, margin 0 0 21px, padding 0 0 3px. The `div` in it has margin 309px 64px 0, a `max-width` of 672px, and is as wide as the text.
- Greeting line: 32px font size, padding 0 0.56em 0 0. The spark icon is 0.72em, and its drawing is larger than its box. At 58px it starts 7px left of the wrapper.
- `[data-log]` is `display: contents`. It has the page color but paints nothing.
- Message box holder: a grid with one column of `minmax(0, 41rem)`, padding 289px 64px 0 and margin -289px 0 0. It lies over the greeting and has no background, and one would hide the greeting.
- Notice slot: as wide as the box, and 0px high while it is empty.
- `fieldset`: 656 x 147. The card in it is 103px high with 8px padding, the footer 44px high with padding 0 6px and muted text.
- `[data-below-box]`: 656px wide and 0px high, and its content overflows it. The wrapper in it is a flow-root 16px below the box, the inner part has margin 32px 0 0 and padding 0 4px. The row with the heading is 28px high, with muted text. The list is a grid of three with 8px padding on top, and its cards are 205 x 143 and solid.
- `[data-incognito-note]`: 592px wide, centered, margin 40px 0 0, padding 0 8px. Three centered lines of 20px in the muted color, with a link in the accent color.
- In a private chat the card of the message box has a 1px dashed border in the text color at about 30%.

What changes with the width of the window. Where between two measured widths it changes is unknown.

| Part | 500 and 620 | 760 | 900 and wider |
|---|---|---|---|
| Sidebar | closed | as wide as always | as wide as always |
| Room beside the message box | 26px | 38px | 74px, more where the column's limit is reached |
| Margin of the wrapper in `[data-greets]` | 118px 0 0 | 118px 20px 0 | 309px 64px 0 |
| Right padding of the greeting line | 0.96em | 0.56em | 0.56em |
| `[data-below-box]` | margin 0 -8px. At 500: flex, `overflow: hidden auto`, 506px high | margin 0 -8px | no margin |
| Its wrapper | `display: contents` | `display: contents` | flow-root (measured from 1000px) |
| Its inner part | padding 0 12px | padding 0 12px | padding 0 4px |

## Code tokens

Colors are written on the elements themselves, and no class names tell the parts apart. Plain code is `pre.code-block__code > code` with `style="color: rgb(234, 236, 240); background: none; font-family: var(--font-mono); white-space: pre"`. Each line is a span, and each part in it is a `<span style="color: rgb(...)">`. The colors follow the account's mode, not the mode the page is switched to. These are the ones of a dark account. A light account's colors are unknown.

| Part | Color |
|---|---|
| Plain text | `rgb(234, 236, 240)` |
| Keyword | `rgb(204, 123, 244)` |
| String | `rgb(155, 233, 99)` |
| Number | `rgb(94, 237, 237)` |
| Comment | `rgb(129, 136, 152)` |
| Type | `rgb(251, 173, 96)` |
| Function name | `rgb(112, 184, 255)` |
| Parameter | `rgb(247, 171, 95)` |
| Property | `rgb(244, 123, 133)` |

## Sidebar and Code page variables

`--df-*` has no values on the root element. The Catppuccin userstyle sets them on `.dframe-root`, and again on `.dframe-sidebar` and `.dframe-card`, which declare their own. It sets `--z0` to `--z6` and `--t0` to `--t9` on `.epitaxy-root` (claude.ai/code). Neither was checked on the live site.

## Variables to theme

Dark mode values. All are set on `.cds-root`, separately for each mode.

```
--cds-alpha-0: hsl(from #fff h s l / 0%)
--cds-alpha-1: hsl(from #fff h s l / 5%)
--cds-alpha-2--mix: #fff 10%
--cds-alpha-2: hsl(from #fff h s l / 10%)
--cds-alpha-3: hsl(from #fff h s l / 20%)
--cds-alpha-4: hsl(from #fff h s l / 35%)
--cds-alpha-5: hsl(from #fff h s l / 50%)
--cds-alpha-6: hsl(from #fff h s l / 60%)
--cds-alpha-7: hsl(from #fff h s l / 70%)
--cds-alpha-8: hsl(from #fff h s l / 85%)
--cds-alpha-9: hsl(from #fff h s l / 95%)
--cds-backdrop: #00000080
--cds-bg-accent-halo: hsl(from #1757ac h s l / 60%)
--cds-bg-accent-layer: color-mix(in srgb, #257de0 6%, transparent)
--cds-bg-accent-muted: color-mix(in srgb, #257de0 10%, transparent)
--cds-bg-accent--mix: #257de0 12%
--cds-bg-accent: color-mix(in srgb, #257de0 12%, transparent)
--cds-bg-danger-halo: hsl(from #a42528 h s l / 60%)
--cds-bg-danger-layer: color-mix(in srgb, #dc3c3d 6%, transparent)
--cds-bg-danger--mix: #dc3c3d 20%
--cds-bg-danger: color-mix(in srgb, #dc3c3d 20%, transparent)
--cds-bg-neutral-hover: #ffffff13
--cds-bg-neutral--mix: #fff 5%
--cds-bg-neutral: hsl(from #fff h s l / 5%)
--cds-bg-pro: color-mix(in srgb, #785ee8 12%, transparent)
--cds-bg-success--mix: #10a122 12%
--cds-bg-success: color-mix(in srgb, #10a122 12%, transparent)
--cds-bg-user-message: hsl(from #fff h s l / 5%)
--cds-bg-warning--mix: #fbb315 8%
--cds-bg-warning: color-mix(in srgb, #fbb315 8%, transparent)
--cds-border-accent: color-mix(in srgb, #257de0 22.2%, transparent)
--cds-border-danger: color-mix(in srgb, #dc3c3d 22.2%, transparent)
--cds-border-editor-comment-open: #fbb315
--cds-border-editor-comment-target: #ae7303
--cds-border-editor-comment: #e49c06
--cds-border-git-added: color-mix(in srgb, #32d74b 40%, transparent)
--cds-border-git-closed: color-mix(in srgb, #ff6159 40%, transparent)
--cds-border-git-conflicting: color-mix(in srgb, #fa832e 40%, transparent)
--cds-border-git-draft: color-mix(in srgb, #a6a6a6 40%, transparent)
--cds-border-git-merged: color-mix(in srgb, #b796ff 40%, transparent)
--cds-border-git-modified: color-mix(in srgb, #ffd014 40%, transparent)
--cds-border-git-removed: color-mix(in srgb, #ff2c56 40%, transparent)
--cds-border-line-muted: color-mix(in srgb, #fff 10%, transparent)
--cds-border-line: color-mix(in srgb, #fff 12%, transparent)
--cds-border-pro: color-mix(in srgb, #785ee8 22.2%, transparent)
--cds-border-stronger: hsl(from #fff h s l / 40%)
--cds-border-strong: hsl(from #fff h s l / 20%)
--cds-border-success: color-mix(in srgb, #10a122 22.2%, transparent)
--cds-border-warning: color-mix(in srgb, #fbb315 15.2%, transparent)
--cds-border: #ffffff0a
--cds-chat-composer-incognito-border: color-mix(in srgb, #e0e0e0 30%, transparent)
--cds-chat-composer-link-hover: #5599e7
--cds-chat-composer-link: #9fc5f4
--cds-clay-emphasized: #ba5b3c
--cds-clay: #d97757
--cds-composer-ring: color-mix(in srgb, #fff 8%, transparent)
--cds-dialog-floor:
--cds-dialog-footer-gap: calc(1.5rem * 1)
--cds-dialog-foot:
--cds-dialog-header-pad: calc(1.125rem * 1)
--cds-dialog-shift: 0px
--cds-dialog-title-leading: calc(1.75rem * 1)
--cds-dialog-title-size: calc(1.25rem * 1)
--cds-fill-accent-hover: #2370cd
--cds-fill-accent: #257de0
--cds-fill-brand-hover: #d97757
--cds-fill-brand-icon-only: #c6613f
--cds-fill-brand: #ba5b3c
--cds-fill-button-ghost-hover: color-mix(in srgb, #fff 7.5%, transparent)
--cds-fill-card-hover: hsl(from #fff h s l / 5%)
--cds-fill-card--mix: #fff 3%
--cds-fill-card: color-mix(in srgb, #fff 3%, transparent)
--cds-fill-control-hover: hsl(from #fff h s l / 20%)
--cds-fill-control: hsl(from #fff h s l / 10%)
--cds-fill-danger-hover: #c83839
--cds-fill-danger: #dc3c3d
--cds-fill-disabled: #ffffff0d
--cds-fill-dot: #257de0
--cds-fill-field-hover-ring: hsl(from #fff h s l / 0%)
--cds-fill-field-ring: hsl(from #fff h s l / 0%)
--cds-fill-field: hsl(from #fff h s l / 5%)
--cds-fill-ghost-hover--mix: #fff 7.5%
--cds-fill-ghost-hover: #ffffff13
--cds-fill-ghost-selected--mix: #fff 15%
--cds-fill-ghost-selected: #ffffff26
--cds-fill-git-added: #32d74b
--cds-fill-git-modified: #ffd014
--cds-fill-git-removed: #ff2c56
--cds-fill-primary-hover: #d7d7d7
--cds-fill-primary-layer: #0000001a
--cds-fill-primary: #efefef
--cds-fill-pro-hover: #6a4ce2
--cds-fill-pro: #785ee8
--cds-fill-secondary-hover: #ffffff37
--cds-fill-secondary-pressed-ring: hsl(from #fff h s l / 10%)
--cds-fill-secondary-ring: transparent
--cds-fill-secondary: #ffffff26
--cds-fill-success-hover: #008a17
--cds-fill-success: #10a122
--cds-fill-warning-hover: #e49c06
--cds-fill-warning: #fbb315
--cds-focus-halo-danger: 0 0 0 7px #a4252805, 0 0 0 5.6px #a4252805, 0 0 0 4.5px #a42
--cds-focus-halo-steps-danger: 0 0 0 7px #a4252805, 0 0 0 5.6px #a4252805, 0 0 0 4.5px #a42
--cds-focus-halo-steps: 0 0 0 7px #1757ac05, 0 0 0 5.6px #1757ac05, 0 0 0 4.5px #175
--cds-focus-halo: 0 0 0 7px #1757ac05, 0 0 0 5.6px #1757ac05, 0 0 0 4.5px #175
--cds-focus-shadow-danger--ring: 0 0 0 1px #dc3c3d, 0 0 0 7px #a4252805, 0 0 0 5.6px #a425280
--cds-focus-shadow-danger: inset 0 0 0 1px #191919, 0 0 0 1px #dc3c3d, 0 0 0 7px #a4252
--cds-focus-shadow--ring: 0 0 0 1px #257de0, 0 0 0 7px #1757ac05, 0 0 0 5.6px #1757ac0
--cds-focus-shadow: inset 0 0 0 1px #191919, 0 0 0 1px #257de0, 0 0 0 7px #1757a
--cds-font-axis-wght-badge: "wght" 480,
--cds-font-axis-wght-body: "wght" 360,
--cds-font-axis-wght-bold: "wght" 560,
--cds-font-axis-wght-control: "wght" 395,
--cds-font-axis-wght-header: "wght" 480,
--cds-font-axis-wght-medium: "wght" 460,
--cds-font-axis-wght-regular: "wght" 360,
--cds-font-axis-wght-semibold: "wght" 540,
--cds-font-axis-wght: "wght" 360,
--cds-font-mono-ui: "anthropic-mono", ui-monospace, monospace, "SF Mono", ui-mon
--cds-font-mono:  "anthropic-mono", ui-monospace, monospace, "SF Mono", ui-mo
--cds-font-sans-display: "anthropic-sans-display", "anthropic-sans", "anthropic-sans-
--cds-font-sans: "anthropic-sans", "anthropic-sans-roman-fallback", system-ui
--cds-font-size-body: calc(.875rem * 1)
--cds-font-size-caption: calc(.75rem * 1)
--cds-font-size-code: calc(.8125rem * 1)
--cds-font-size-display: calc(1.75rem * 1)
--cds-font-size-footnote: calc(.8125rem * 1)
--cds-font-size-heading: calc(.9375rem * 1)
--cds-font-size-page-title: calc(1.5rem * 1)
--cds-font-size-prose: .9375rem
--cds-font-size-text-entry-floor:
--cds-font-size-title: calc(1.375rem * 1)
--cds-font-voice: "anthropic-serif", "Anthropic Serif Fallback Georgia", "Anth
--cds-font-weight-badge: 500
--cds-font-weight-body: 400
--cds-font-weight-bold: 600
--cds-font-weight-control: 435
--cds-font-weight-header: 520
--cds-font-weight-medium: 500
--cds-font-weight-os-medium:
--cds-font-weight-os-semibold:
--cds-font-weight-regular: 400
--cds-font-weight-semibold: 580
--cds-font-wght-badge: "wght" 480
--cds-font-wght-body: "wght" 360
--cds-font-wght-bold: "wght" 560
--cds-font-wght-control: "wght" 395
--cds-font-wght-header: "wght" 480
--cds-font-wght-medium: "wght" 460
--cds-font-wght-regular: "wght" 360
--cds-font-wght-semibold: "wght" 540
--cds-gray-0: #fff
--cds-gray-10: #fcfcfc
--cds-gray-20: #f9f9f9
--cds-gray-30: #f6f6f6
--cds-gray-40: #f3f3f3
--cds-gray-50: #efefef
--cds-gray-60: #ececec
--cds-gray-70: #e9e9e9
--cds-gray-80: #e6e6e6
--cds-gray-90: #e3e3e3
--cds-gray-100: #e0e0e0
--cds-gray-150: #d1d1d1
--cds-gray-200: #c2c2c2
--cds-gray-250: #b3b3b3
--cds-gray-300: #a4a4a4
--cds-gray-350: #959595
--cds-gray-400: #878787
--cds-gray-450: #797979
--cds-gray-500: #6b6b6b
--cds-gray-550: #5e5e5e
--cds-gray-600: #515151
--cds-gray-650: #444
--cds-gray-700: #383838
--cds-gray-750: #2c2c2c
--cds-gray-800: #202020
--cds-gray-810: #1e1e1e
--cds-gray-820: #1c1c1c
--cds-gray-830: #1a1a1a
--cds-gray-840: #181818
--cds-gray-850: #151515
--cds-gray-860: #131313
--cds-gray-870: #111
--cds-gray-880: #0f0f0f
--cds-gray-890: #0d0d0d
--cds-gray-900: #0b0b0b
--cds-ground-fill-keeps-line:
--cds-ground-fill:
--cds-ground-keeps-line:
--cds-ground-line-kept:
--cds-ground-line:
--cds-ground-next:
--cds-ground:
--cds-leading-body: calc(1.25rem * 1)
--cds-leading-caption: calc(1.0625rem * 1)
--cds-leading-code: calc(1.1875rem * 1)
--cds-leading-display: calc(2.25rem * 1)
--cds-leading-footnote: calc(1.0625rem * 1)
--cds-leading-heading: calc(1.25rem * 1)
--cds-leading-page-title: calc(2rem * 1)
--cds-leading-prose: 1.3125rem
--cds-leading-title: calc(1.75rem * 1)
--cds-message-bubble-item-gap:
--cds-message-bubble-measure:
--cds-message-bubble-pad-x:
--cds-message-bubble-pad-y:
--cds-message-bubble-radius:
--cds-message-bubble-stack-gap:
--cds-neutral-0: #0b0b0b
--cds-neutral-10: #0d0d0d
--cds-neutral-20: #0f0f0f
--cds-neutral-30: #111
--cds-neutral-40: #131313
--cds-neutral-50: #151515
--cds-neutral-60: #181818
--cds-neutral-70: #1a1a1a
--cds-neutral-80: #1c1c1c
--cds-neutral-90: #1e1e1e
--cds-neutral-100: #202020
--cds-neutral-150: #2c2c2c
--cds-neutral-200: #383838
--cds-neutral-250: #444
--cds-neutral-300: #515151
--cds-neutral-350: #5e5e5e
--cds-neutral-400: #6b6b6b
--cds-neutral-450: #797979
--cds-neutral-500: #878787
--cds-neutral-550: #959595
--cds-neutral-600: #a4a4a4
--cds-neutral-650: #b3b3b3
--cds-neutral-700: #c2c2c2
--cds-neutral-750: #d1d1d1
--cds-neutral-800: #e0e0e0
--cds-neutral-810: #e3e3e3
--cds-neutral-820: #e6e6e6
--cds-neutral-830: #e9e9e9
--cds-neutral-840: #ececec
--cds-neutral-850: #efefef
--cds-neutral-860: #f3f3f3
--cds-neutral-870: #f6f6f6
--cds-neutral-880: #f9f9f9
--cds-neutral-890: #fcfcfc
--cds-neutral-900: #fff
--cds-oncolor-200: #f8f8f7bf
--cds-oncolor-300: #f8f8f780
--cds-on-accent: #fff
--cds-on-brand: #fff
--cds-on-danger: #fff
--cds-on-primary: #191919
--cds-on-pro: #fff
--cds-on-success: #fff
--cds-on-warning: #442800
--cds-page-bg: #191919
--cds-prose-axis-wght-heading-serif: "wght" 480,
--cds-prose-code-color:
--cds-prose-marker-color:
--cds-prose-struck-color:
--cds-prose-weight-heading-serif: 520
--cds-radius-composer: calc(.875rem * 1)
--cds-radius: calc(.5rem * 1)
--cds-segmented-control-thumb: hsl(from #fff h s l / 20%)
--cds-segmented-control-track: hsl(from #fff h s l / 5%)
--cds-shadow-color: #0000003d
--cds-shadow-drop-glow-danger: inset 0 0 24px -2px hsl(from #dc3c3d h s l / 20%)
--cds-shadow-drop-glow: inset 0 0 24px -2px hsl(from #257de0 h s l / 20%)
--cds-shadow-drop-ring-danger: inset 0 0 0 2px #dc3c3d
--cds-shadow-drop-ring: inset 0 0 0 2px #257de0
--cds-shadow-lg: 0 4px 8px 0 hsl(from #0b0b0b h s l / 8%), 0 12px 28px -2px #
--cds-shadow-md: 0 2px 4px 0 hsl(from #0b0b0b h s l / 7%), 0 6px 16px 0 #0000
--cds-shadow-popover: 0 8px 24px #00000052, 0 2px 6px #0003
--cds-shadow-sm: 0 1px 2px 0 hsl(from #0b0b0b h s l / 6%), 0 2px 8px 0 #00000
--cds-solid-muted: #878787
--cds-solid-primary: #efefef
--cds-solid-secondary: #c2c2c2
--cds-sticky-edge-active: 0
--cds-sticky-edge-end: 0
--cds-sticky-edge-start: 0
--cds-sticky-header-top:
--cds-surface-0: #0b0b0b
--cds-surface-1: #191919
--cds-surface-2: #1f1f1f
--cds-surface-3: #1f1f1f
--cds-surface-panel: #1f1f1f
--cds-surface-popover: #303030
--cds-surface-sidebar: #1f1f1f
--cds-text-accent: #6aabf1
--cds-text-button-disabled: #fff6
--cds-text-button-icon-disabled: #fff6
--cds-text-danger: #f49090
--cds-text-diff-added: #32d74b
--cds-text-disabled: hsl(from #fff h s l / 35%)
--cds-text-git-added: #32d74b
--cds-text-git-closed: #ff6159
--cds-text-git-conflicting: #fa832e
--cds-text-git-draft: #a6a6a6
--cds-text-git-merged: #b796ff
--cds-text-git-modified: #ffd014
--cds-text-git-removed: #ff2c56
--cds-text-link-color:
--cds-text-muted: #ffffff91
--cds-text-placeholder: #ffffff74
--cds-text-primary: #ffffffed
--cds-text-pro: #a89af0
--cds-text-secondary: #ffffff91
--cds-text-success: #53c556
--cds-text-tint-aqua: #2bc6a5
--cds-text-tint-blue: #6aabf1
--cds-text-tint-green: #53c556
--cds-text-tint-magenta: #ee7fac
--cds-text-tint-orange: #f18a59
--cds-text-tint-red: #f17778
--cds-text-tint-violet: #a89af0
--cds-text-tint-yellow: #e49c06
--cds-text-warning: #e49c06
--cds-text-wrap-style:
--cds-tooltip-bg: #303030
--cds-tooltip-fg: #ffffffed
--font-claude-response: "anthropic-serif", "Anthropic Serif Fallback Georgia", "Anth
--font-mono: "anthropic-mono", ui-monospace, monospace
--font-sans-fallbacks: system-ui, "Segoe UI", Roboto, Helvetica, Arial, "PingFang S
--font-sans-scripts: "PingFang SC", "PingFang TC", "Hiragino Sans", "Anthropic Ra
--font-sans-serif: "anthropic-sans", "anthropic-sans-roman-fallback", system-ui
--font-sans: "anthropic-sans", "anthropic-sans-roman-fallback", system-ui
--font-serif-scripts: "Anthropic Ratio Fallback", "PingFang SC", "Microsoft YaHei"
--font-serif: "anthropic-serif", "Anthropic Serif Fallback Georgia", "Anth
--font-ui-dyslexic: "OpenDyslexic", "anthropic-sans", "anthropic-sans-roman-fall
--font-ui-serif: "anthropic-serif", "Anthropic Serif Fallback Georgia", "Anth
--font-ui: "anthropic-sans", "anthropic-sans-roman-fallback", system-ui
--font-user-message: "anthropic-sans", "anthropic-sans-roman-fallback", system-ui
--font-voice: "anthropic-serif", "Anthropic Serif Fallback Georgia", "Anth
--font-weight-bold: 600
--font-weight-light: 300
--font-weight-medium: 435
--font-weight-normal: 400
--font-weight-semibold: 520
```
