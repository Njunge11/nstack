import derivedQueryKey from "./rules/derived-query-key.mjs";
import effectNoFetch from "./rules/effect-no-fetch.mjs";
import errorFileIsSharedPage from "./rules/error-file-is-shared-page.mjs";
import failureChannel from "./rules/failure-channel.mjs";
import fieldOrientation from "./rules/field-orientation.mjs";
import iconButtonName from "./rules/icon-button-name.mjs";
import layoutNoRuntimeData from "./rules/layout-no-runtime-data.mjs";
import noComponentTest from "./rules/no-component-test.mjs";
import noNestedButton from "./rules/no-nested-button.mjs";
import noPropsInState from "./rules/no-props-in-state.mjs";
import noZoomLock from "./rules/no-zoom-lock.mjs";
import oneConcernSentence from "./rules/one-concern-sentence.mjs";
import oneFreshnessLayer from "./rules/one-freshness-layer.mjs";
import oneQueryClient from "./rules/one-query-client.mjs";
import optimisticToggle from "./rules/optimistic-toggle.mjs";
import prefetchNotAwaited from "./rules/prefetch-not-awaited.mjs";
import responsiveMdStep from "./rules/responsive-md-step.mjs";
import restrictedSyntax from "./rules/restricted-syntax.mjs";
import segmentHasLoadingAndError from "./rules/segment-has-loading-and-error.mjs";
import staleTimeAboveZero from "./rules/stale-time-above-zero.mjs";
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
    "effect-no-fetch": effectNoFetch,
    "error-file-is-shared-page": errorFileIsSharedPage,
    "failure-channel": failureChannel,
    "field-orientation": fieldOrientation,
    "icon-button-name": iconButtonName,
    "layout-no-runtime-data": layoutNoRuntimeData,
    "no-component-test": noComponentTest,
    "no-nested-button": noNestedButton,
    "no-props-in-state": noPropsInState,
    "no-zoom-lock": noZoomLock,
    "one-concern-sentence": oneConcernSentence,
    "one-freshness-layer": oneFreshnessLayer,
    "one-query-client": oneQueryClient,
    "optimistic-toggle": optimisticToggle,
    "prefetch-not-awaited": prefetchNotAwaited,
    "responsive-md-step": responsiveMdStep,
    "restricted-syntax": restrictedSyntax,
    "segment-has-loading-and-error": segmentHasLoadingAndError,
    "stale-time-above-zero": staleTimeAboveZero,
    "suspense-no-loading-branch": suspenseNoLoadingBranch,
    "test-named-after-source": testNamedAfterSource,
    "tokens-only": tokensOnly,
  },
};
