# UI layout roadmap

The side panel should keep the existing style, branch, and station editors while making map structure easier to browse. Treat browsing, inspecting, and pinning as separate concepts: a selected item is the one whose settings are open; a pinned item is a shortcut that remains available while editing elsewhere.

## Steps

1. **Make branches and stations browsable in place.** Replace the hidden branch and station dropdown options with visible choices. Keep branch choices and the create-branch action compact and inline, add station-name filtering, retain branch grouping and existing station badges, and keep the outlined station browser visible while its detail settings scroll independently. Allow the station browser to collapse to save space on smaller screens. This is the first implementation step.
2. **Add pinned stations.** Let users pin multiple stations for quick access without changing the active selection. Keep pins associated with both branch context and station identity, since a station may appear on more than one branch path. Decide whether pins are project-persisted or session-only before implementing storage.
3. **Preserve inspection through edits.** Avoid resetting the active selection just because the side panel closes. After a topology edit, keep the selected item if it still exists; otherwise choose a predictable nearby item and ensure its branch context remains valid.
4. **Evaluate a unified outline and inspector.** Consider a tree containing all branches and stations beside the settings for the active item. Prototype it at desktop and mobile widths before replacing the three existing tabs.

## First step

The branch tab now exposes branch choices and the create-branch action as compact buttons, with wrapping and overflow scrolling when needed. The station tab exposes branch-grouped stations in an outlined, searchable, independently scrollable and collapsible list that remains available while editing station settings. Selecting a row still drives the existing Redux selection and editor controls; pinned items and selection-persistence changes are intentionally deferred to later steps.
