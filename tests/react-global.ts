// Components use the automatic JSX runtime in Next; under tsx they compile to
// React.createElement, so tests that render them load this file first.
import * as React from "react";
(globalThis as { React?: typeof React }).React = React;
