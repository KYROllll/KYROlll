cmake_minimum_required(VERSION 3.22)

project(KyroSoul VERSION 1.4.0 LANGUAGES C CXX)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)

if(APPLE)
    set(CMAKE_OSX_DEPLOYMENT_TARGET "12.0" CACHE STRING "Minimum macOS version")
endif()

#-------------------------------------------------------------------------------
# JUCE 8 (pinned). Set -DKYRO_SOUL_JUCE_PATH=/path/to/JUCE to build offline.
#-------------------------------------------------------------------------------
include(FetchContent)

set(KYRO_SOUL_JUCE_TAG "8.0.15" CACHE STRING "Pinned JUCE release")

if(KYRO_SOUL_JUCE_PATH)
    add_subdirectory("${KYRO_SOUL_JUCE_PATH}" "${CMAKE_BINARY_DIR}/_juce" EXCLUDE_FROM_ALL)
else()
    FetchContent_Declare(JUCE
        GIT_REPOSITORY https://github.com/juce-framework/JUCE.git
        GIT_TAG ${KYRO_SOUL_JUCE_TAG}
        GIT_SHALLOW TRUE)
    FetchContent_MakeAvailable(JUCE)
endif()

#-------------------------------------------------------------------------------
# The official flower emblem, compiled into the binary.
#-------------------------------------------------------------------------------
juce_add_binary_data(KyroSoulBrandData
    SOURCES
        assets/brand/flower_mark.png
    NAMESPACE
        KyroSoulBrandData)

#-------------------------------------------------------------------------------
# The plug-in
#-------------------------------------------------------------------------------
juce_add_plugin(KyroSoul
    PRODUCT_NAME                "KYROlll SOUL"
    COMPANY_NAME                "KYROlll"
    BUNDLE_ID                   "store.kyroill.soul"
    VERSION                     ${PROJECT_VERSION}
    PLUGIN_MANUFACTURER_CODE    Kyro
    PLUGIN_CODE                 Ksl1
    FORMATS                     AU VST3 Standalone
    IS_SYNTH                    FALSE
    NEEDS_MIDI_INPUT            FALSE
    NEEDS_MIDI_OUTPUT           FALSE
    IS_MIDI_EFFECT              FALSE
    EDITOR_WANTS_KEYBOARD_FOCUS TRUE
    COPY_PLUGIN_AFTER_BUILD     FALSE
    AU_MAIN_TYPE                kAudioUnitType_Effect
    VST3_CATEGORIES             Fx
    VST3_SUBCATEGORIES          Fx)

target_sources(KyroSoul PRIVATE
    src/core/SoulEngine.cpp
    src/plugin/PluginProcessor.cpp
    src/plugin/PluginEditor.cpp
    src/ui/BrandAssets.cpp
    src/ui/FlowerEmblem.cpp
    src/ui/SoulControls.cpp
    src/ui/SoulScope.cpp)

target_include_directories(KyroSoul PRIVATE src)

target_compile_definitions(KyroSoul PRIVATE
    JUCE_WEB_BROWSER=0
    JUCE_USE_CURL=0
    JUCE_VST3_CAN_REPLACE_VST2=0
    JUCE_STRICT_REFCOUNTEDPOINTER=1)

target_link_libraries(KyroSoul PRIVATE
    KyroSoulBrandData
    juce::juce_audio_utils
    juce::juce_audio_processors
    juce::juce_gui_extra
    juce::juce_recommended_config_flags
    juce::juce_recommended_warning_flags)

juce_generate_juce_header(KyroSoul)

#-------------------------------------------------------------------------------
# Dependency-free DSP tests (no JUCE needed).
#-------------------------------------------------------------------------------
option(KYRO_SOUL_BUILD_TESTS "Build the headless DSP test executable" ON)

if(KYRO_SOUL_BUILD_TESTS)
    enable_testing()

    add_executable(SoulEngineTests
        tests/soul_engine_test.cpp
        src/core/SoulEngine.cpp)

    target_include_directories(SoulEngineTests PRIVATE src)
    set_target_properties(SoulEngineTests PROPERTIES CXX_STANDARD 17)

    add_test(NAME SoulEngineTests COMMAND SoulEngineTests)
endif()
