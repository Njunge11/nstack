import derivedQueryKey from "./rules/derived-query-key.mjs";
import errorFileIsSharedPage from "./rules/error-file-is-shared-page.mjs";
import failureChannel from "./rules/failure-channel.mjs";
import iconButtonName from "./rules/icon-button-name.mjs";
import noComponentTest from "./rules/no-component-test.mjs";
import noZoomLock from "./rules/no-zoom-lock.mjs";
import prefetchNotAwaited from "./rules/prefetch-not-awaited.mjs";
import responsiveMdStep from "./rules/responsive-md-step.mjs";
import restrictedSyntax from "./rules/restricted-syntax.mjs";
import segmentHasLoadingAndError from "./rules/segment-has-loading-and-error.mjs";
import suspenseNoLoadingBranch from "./rules/suspense-no-loading-branch.mjs";
import testNamedAfterSource from "./rules/test-named-after-source.mjs";
import tokensOnly from "./rules/tokens-only.mjs";

/**
 * The nstack rules as an oxlint JS plugin (oxlint docs, "JS Plugins"): each
 * rule file exports `{ meta, create(context) }`.
 */
export default {
  meta: { name: "nstack" },
  rules: {
    "derived-query-key": derivedQueryKey,
    "error-file-is-shared-page": errorFileIsSharedPage,
    "failure-channel": failureChannel,
    "icon-button-name": iconButtonName,
    "no-component-test": noComponentTest,
    "no-zoom-lock": noZoomLock,
    "prefetch-not-awaited": prefetchNotAwaited,
    "responsive-md-step": responsiveMdStep,
    "restricted-syntax": restrictedSyntax,
    "segment-has-loading-and-error": segmentHasLoadingAndError,
    "suspense-no-loading-branch": suspenseNoLoadingBranch,
    "test-named-after-source": testNamedAfterSource,
    "tokens-only": tokensOnly,
  },
};
