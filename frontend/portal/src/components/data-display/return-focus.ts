import * as React from "react";

/** For a dialog that is there only while it is open: the keyboard goes back to the
 *  button that asked for it, once it is closed. */
export function useReturnFocus() {
  const [opener] = React.useState(() => document.activeElement);
  React.useEffect(
    () => () => {
      window.setTimeout(() => {
        if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
      });
    },
    [opener],
  );
}
