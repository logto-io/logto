declare module '@webdecoy/fcaptcha-client' {
  const sdk: {
    invisible: (options: { siteKey: string; serverUrl: string; autoScore: boolean }) => {
      execute: (action: string) => Promise<{ success: boolean; token?: string }>;
      destroy: () => void;
    };
  };
  export default sdk;
}
