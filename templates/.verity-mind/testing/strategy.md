# Testing strategy

Status: `unknown`.

## Layers in use

Record which of unit, integration, live functional, and end-to-end testing the
project actually runs - not the layers it claims.

## What is trusted

Name the checks whose passing is treated as evidence of behavior, and the ones
whose passing only proves the test runs. A test that mocks away the behavior it
is supposed to catch belongs in the second list.
