/*
 *  Copyright 2016-2024 Qameta Software Inc
 *
 *  Licensed under the Apache License, Version 2.0 (the "License");
 *  you may not use this file except in compliance with the License.
 *  You may obtain a copy of the License at
 *
 *      http://www.apache.org/licenses/LICENSE-2.0
 *
 *  Unless required by applicable law or agreed to in writing, software
 *  distributed under the License is distributed on an "AS IS" BASIS,
 *  WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 *  See the License for the specific language governing permissions and
 *  limitations under the License.
 */
package io.qameta.allure.core;

import lombok.Data;
import lombok.experimental.Accessors;

import java.io.Serializable;
import java.util.ArrayList;
import java.util.List;

/**
 * Configuration for multi-report mode.
 * Contains information about multiple reports to be aggregated.
 *
 * @author Qameta Software Inc
 */
@Data
@Accessors(chain = true)
public class MultiReportConfig implements Serializable {

    private static final long serialVersionUID = 1L;

    /**
     * Whether multi-report mode is enabled.
     */
    private boolean multiReportMode = false;

    /**
     * Base directory containing multiple reports.
     */
    private String reportsBaseDir;

    /**
     * List of report configurations.
     */
    private List<ReportInfo> reports = new ArrayList<>();

    /**
     * Information about a single report.
     */
    @Data
    @Accessors(chain = true)
    public static class ReportInfo implements Serializable {

        private static final long serialVersionUID = 1L;

        /**
         * Report name/identifier.
         */
        private String name;

        /**
         * Relative path to the report directory from reportsBaseDir.
         */
        private String path;
    }
}
