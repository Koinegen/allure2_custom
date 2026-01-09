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
package io.qameta.allure;

import io.qameta.allure.core.Configuration;
import io.qameta.allure.core.FileSystemReportStorage;
import io.qameta.allure.core.InMemoryReportStorage;
import io.qameta.allure.core.LaunchResults;
import io.qameta.allure.core.MultiReportConfig;
import io.qameta.allure.core.ReportWebGenerator;
import io.qameta.allure.util.DeleteVisitor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.DirectoryStream;
import java.nio.file.FileVisitResult;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.SimpleFileVisitor;
import java.nio.file.attribute.BasicFileAttributes;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Objects;
import java.util.stream.Collectors;

/**
 * @author charlie (Dmitry Baev).
 */
public class ReportGenerator {

    private static final Logger LOGGER = LoggerFactory.getLogger(ReportGenerator.class);

    private final Configuration configuration;

    public ReportGenerator(final Configuration configuration) {
        this.configuration = configuration;
    }

    private LaunchResults readResults(final Path resultsDirectory) {
        final DefaultResultsVisitor visitor = new DefaultResultsVisitor(configuration);
        configuration.getExtensions(Reader.class)
                .forEach(reader -> reader.readResults(configuration, visitor, resultsDirectory));
        return visitor.getLaunchResults();
    }

    private void aggregate(final List<LaunchResults> results, final ReportStorage storage) {
        processOldAggregators(results, storage);

        for (final Aggregator2 aggregator : configuration.getExtensions(Aggregator2.class)) {
            aggregator.aggregate(configuration, results, storage);
        }
    }

    @SuppressWarnings("deprecation")
    private void processOldAggregators(final List<LaunchResults> results,
                                       final ReportStorage storage) {
        Path tempDir = null;
        try {
            tempDir = Files.createTempDirectory("allure-");

            for (Aggregator aggregator : configuration.getExtensions(Aggregator.class)) {
                aggregator.aggregate(configuration, results, tempDir);
            }

            final Path finalTempDir = tempDir;
            Files.walkFileTree(tempDir, new SimpleFileVisitor<Path>() {
                @Override
                public FileVisitResult visitFile(final Path file,
                                                 final BasicFileAttributes attrs) {
                    final String fileId = file.relativize(finalTempDir).toString();
                    storage.addDataFile(fileId, file);
                    return FileVisitResult.CONTINUE;
                }
            });
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        } finally {
            if (Objects.nonNull(tempDir)) {
                try {
                    Files.walkFileTree(tempDir, new DeleteVisitor());
                } catch (IOException ignored) {
                    // do nothing
                }
            }
        }

    }

    public void generate(final Path outputDirectory, final List<Path> resultsDirectories) {
        generate(
                new FileSystemReportStorage(outputDirectory),
                outputDirectory,
                resultsDirectories
        );
    }

    public void generate(final Path outputDirectory, final Path... resultsDirectories) {
        generate(outputDirectory, Arrays.asList(resultsDirectories));
    }

    private void generate(final ReportStorage storage,
                          final Path outputDirectory,
                          final List<Path> resultsDirectories) {
        final List<LaunchResults> results = resultsDirectories.stream()
                .filter(this::isValidResultsDirectory)
                .map(this::readResults)
                .collect(Collectors.toList());
        aggregate(results, storage);
        new ReportWebGenerator().generate(configuration, storage, outputDirectory);
    }

    public void generateSingleFile(final Path outputDirectory, final List<Path> resultsDirectories) {
        final InMemoryReportStorage storage = new InMemoryReportStorage();
        generate(storage, outputDirectory, resultsDirectories);
    }

    /**
     * Generate multi-report mode: frontend only, loads data from multiple reports dynamically.
     *
     * @param outputDirectory the output directory for the report
     * @param reportsDirectory the directory containing multiple reports
     */
    public void generateMultiReport(final Path outputDirectory, final Path reportsDirectory) {
        if (Objects.isNull(reportsDirectory) || Files.notExists(reportsDirectory)) {
            LOGGER.error("Reports directory {} does not exist", reportsDirectory);
            throw new IllegalArgumentException("Reports directory does not exist");
        }

        final MultiReportConfig config = discoverReports(reportsDirectory);
        final FileSystemReportStorage storage = new FileSystemReportStorage(outputDirectory);
        new ReportWebGenerator().generateMultiReport(configuration, storage, outputDirectory, config);
    }

    /**
     * Discover reports in the given directory.
     * Supports both flat structure (reports at first level) and nested structure (reports in subdirectories).
     *
     * @param reportsDirectory the directory to scan
     * @return multi-report configuration
     */
    private MultiReportConfig discoverReports(final Path reportsDirectory) {
        final String reportsBaseDirName = reportsDirectory.getFileName().toString();

        final MultiReportConfig config = new MultiReportConfig()
                .setMultiReportMode(true)
                .setReportsBaseDir(reportsBaseDirName);

        final List<MultiReportConfig.ReportInfo> reports = new ArrayList<>();

        try (DirectoryStream<Path> stream = Files.newDirectoryStream(reportsDirectory)) {
            for (final Path itemPath : stream) {
                if (Files.isDirectory(itemPath)) {
                    // Check if this directory is a report itself (flat structure)
                    if (isAllureReport(itemPath)) {
                        final String reportName = itemPath.getFileName().toString();
                        final String relativePath = reportName;
                        reports.add(new MultiReportConfig.ReportInfo()
                                .setName(reportName)
                                .setPath(relativePath));
                    } else {
                        // Check if there's a report subdirectory (nested structure)
                        final Path reportSubdir = itemPath.resolve("report");
                        if (Files.isDirectory(reportSubdir) && isAllureReport(reportSubdir)) {
                            final String reportName = itemPath.getFileName().toString();
                            final String relativePath = itemPath.getFileName().toString() + "/report";
                            reports.add(new MultiReportConfig.ReportInfo()
                                    .setName(reportName)
                                    .setPath(relativePath));
                        }
                    }
                }
            }
        } catch (IOException e) {
            LOGGER.error("Error scanning reports directory {}", reportsDirectory, e);
            throw new UncheckedIOException(e);
        }

        config.setReports(reports);
        return config;
    }

    /**
     * Check if a directory is an Allure report (has widgets/ or data/ subdirectory).
     *
     * @param directory the directory to check
     * @return true if the directory appears to be an Allure report
     */
    private boolean isAllureReport(final Path directory) {
        final Path widgetsDir = directory.resolve("widgets");
        final Path dataDir = directory.resolve("data");
        return Files.exists(widgetsDir) || Files.exists(dataDir);
    }

    private boolean isValidResultsDirectory(final Path resultsDirectory) {
        if (Files.notExists(resultsDirectory)) {
            LOGGER.warn("{} does not exist", resultsDirectory);
            return false;
        }
        if (!Files.isDirectory(resultsDirectory)) {
            LOGGER.warn("{} is not a directory", resultsDirectory);
            return false;
        }
        return true;
    }
}
