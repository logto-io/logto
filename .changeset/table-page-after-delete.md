---
"@logto/console": patch
---

fix tables showing no data after the last item on the last page is removed

When the current page of a table no longer exists, for example after removing the only user on page 2 of a role, Console now goes to the last page that does. Before, the table looked empty, and the page buttons disappeared if only one page was left.
